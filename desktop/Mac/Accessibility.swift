import Cocoa
import ApplicationServices

// No capture, OCR, Accessibility value scraping, clipboard reads or
// event taps. Resolve only the current user-requested surface and discard it.
enum AX {
    static func tune(_ e:AXUIElement)->AXUIElement {
        AXUIElementSetMessagingTimeout(e,0.16)
        return e
    }
    static func attr(_ e:AXUIElement,_ name:String)->CFTypeRef? {
        var value:CFTypeRef?
        guard AXUIElementCopyAttributeValue(e,name as CFString,&value) == .success else{return nil}
        return value
    }
    static func element(_ e:AXUIElement,_ name:String)->AXUIElement? {
        guard let v=attr(e,name),CFGetTypeID(v)==AXUIElementGetTypeID() else{return nil}
        return tune(unsafeBitCast(v,to:AXUIElement.self))
    }
    static func items(_ e:AXUIElement,_ name:String,limit:Int=160)->[AXUIElement] {
        var arr:CFArray?
        guard AXUIElementCopyAttributeValues(e,name as CFString,0,limit,&arr) == .success,
              let values=arr as? [AnyObject] else{return []}
        return values.compactMap{v in
            CFGetTypeID(v)==AXUIElementGetTypeID() ? tune(unsafeBitCast(v,to:AXUIElement.self)) : nil
        }
    }
    static func string(_ e:AXUIElement,_ name:String)->String { (attr(e,name) as? String) ?? "" }
    static func role(_ e:AXUIElement)->String {string(e,kAXRoleAttribute)}
    static func secure(_ e:AXUIElement)->Bool {
        let subtype=string(e,kAXSubroleAttribute)
        return subtype==kAXSecureTextFieldSubrole || subtype.lowercased().contains("secure") || role(e)=="AXSecureTextField"
    }
    static func enabled(_ e:AXUIElement)->Bool { (attr(e,kAXEnabledAttribute) as? Bool) != false }
    static func writable(_ e:AXUIElement,_ name:String)->Bool {
        var ok:DarwinBoolean=false
        return AXUIElementIsAttributeSettable(e,name as CFString,&ok) == .success && ok.boolValue
    }
    static func actions(_ e:AXUIElement)->[String] {
        var names:CFArray?
        guard AXUIElementCopyActionNames(e,&names) == .success else{return []}
        return (names as? [String]) ?? []
    }
    static func bounds(_ e:AXUIElement)->Box? {
        guard let p=attr(e,kAXPositionAttribute),let s=attr(e,kAXSizeAttribute),
              CFGetTypeID(p)==AXValueGetTypeID(),CFGetTypeID(s)==AXValueGetTypeID() else{return nil}
        var point=CGPoint.zero,size=CGSize.zero
        guard AXValueGetValue(unsafeBitCast(p,to:AXValue.self),.cgPoint,&point),
              AXValueGetValue(unsafeBitCast(s,to:AXValue.self),.cgSize,&size),
              [point.x,point.y,size.width,size.height].allSatisfy({$0.isFinite && abs($0)<1000000}) else {return nil}
        let b=Box(Int(point.x),Int(point.y),Int(size.width),Int(size.height))
        return b.valid ? b:nil
    }
    static func pid(_ e:AXUIElement)->pid_t? {
        var result:pid_t=0
        guard AXUIElementGetPid(e,&result) == .success,result>0 else{return nil}
        return result
    }
    // Never let a missing suffix silently change the command identity.
    // A long but valid name can go to the ordinary Read in parts review.
    static func actionName(_ text:String)->String? {
        let words=text.split(whereSeparator:{$0.isWhitespace}).joined(separator:" ")
        guard words.utf16.count<=512,!words.unicodeScalars.contains(where:{s in
            s.value<32 || (127...159).contains(s.value) || (0x202a...0x202e).contains(s.value) ||
            (0x2066...0x2069).contains(s.value) || CharacterSet.illegalCharacters.contains(s)
        }) else{return nil}
        return words
    }
    static func label(_ e:AXUIElement,role:String)->String? {
        // In particular, never read AXValue, selected text, a document
        // URL, or the contents of a text view to build the menu.
        for property in [kAXTitleAttribute,kAXDescriptionAttribute,kAXHelpAttribute] {
            guard let clean=actionName(string(e,property)) else{return nil}
            if !clean.isEmpty{return clean}
        }
        guard let description=actionName(string(e,kAXRoleDescriptionAttribute)) else{return nil}
        return description.isEmpty ? actionName(String(role.dropFirst(2))):description
    }
    struct Object {
        let node:AXUIElement
        let op:String
        let label:String
        let role:String
        let frame:Box?
        let value:Control
        func stillApplies(in pid:Int32)->Bool {
            guard AX.pid(node)==pid, AX.role(node)==role,AX.enabled(node),!AX.secure(node),
                  (AX.attr(node,"AXHidden") as? Bool) != true,
                  AX.label(node,role:role)==label,AX.bounds(node)==frame else {return false}
            if op=="focus" {return AX.writable(node,kAXFocusedAttribute)}
            return AX.actions(node).contains(op)
        }
    }

    static func collect(_ area:Area,pid:pid_t,window:AXUIElement?,focus:AXUIElement?)->([Object],Bool) {
        let root=tune(AXUIElementCreateApplication(pid))
        let roots:[AXUIElement]
        switch area {
        case .menus:roots=[element(root,kAXMenuBarAttribute)].compactMap{$0}
        case .controls:roots=[window ?? root]
        case .windows:roots=items(root,kAXWindowsAttribute,limit:96)
        case .focused:roots=[focus].compactMap{$0}
        }
        let begin=ProcessInfo.processInfo.systemUptime
        var out=[Object]()
        var pending=roots.map{($0,0,"")}, offset=0
        var seen=Set<AXUIElement>()
        var limited=false
        let actionsWeKnow:[(String,String)]=[
            (kAXPressAction,"Press"),(kAXShowMenuAction,"Show menu"),(kAXIncrementAction,"Increase"),
            (kAXDecrementAction,"Decrease"),(kAXConfirmAction,"Confirm"),(kAXPickAction,"Choose"),
            (kAXRaiseAction,"Raise"),(kAXCancelAction,"Cancel")
        ]
        while offset<pending.count {
            if out.count>=180 || offset>=650 || ProcessInfo.processInfo.systemUptime-begin>2.4 {limited=true;break}
            let (e,depth,parent)=pending[offset];offset+=1
            guard seen.insert(e).inserted,pid==AX.pid(e) else{continue}
            let role=role(e)
            if role.isEmpty || secure(e) || (attr(e,"AXHidden") as? Bool)==true {continue}
            let raw=actions(e)
            var eligible=actionsWeKnow.filter{raw.contains($0.0)}
            if area == .windows {eligible=eligible.filter{$0.0==kAXRaiseAction}}
            if area == .controls && role==kAXWindowRole {eligible=[]}
            if area != .windows && [kAXTextAreaRole,kAXTextFieldRole,kAXComboBoxRole,"AXSearchField"].contains(role)
                  && writable(e,kAXFocusedAttribute) { eligible.insert(("focus","Focus"),at:0) }
            let candidate=eligible.isEmpty ? "" : label(e,role:role)
            if candidate==nil {eligible=[];limited=true}
            let name=candidate ?? ""
            let frame=eligible.isEmpty ? nil : bounds(e)
            if !eligible.isEmpty, enabled(e) {
                let identifier=string(e,kAXIdentifierAttribute)
                let tag=identifier.isEmpty ? nil : String(CFHash(e))+"-"+String(identifier.hashValue)
                for (op,verb) in eligible {
                    let key=tag.map{$0+"-"+op}
                    let shown=Control(token:out.count,label:name,role:String(role.dropFirst(2)),verb:verb,
                        frame:frame,group:parent,key:key)
                    out.append(Object(node:e,op:op,label:name,role:role,frame:frame,value:shown))
                }
            }
            if area == .windows || area == .focused {continue}
            if depth>=18 || pending.count>=900 {limited=true;continue}
            let next=items(e,kAXChildrenAttribute)
            if next.count>=160 {limited=true}
            let ancestor=area == .menus && !name.isEmpty ? name:parent
            for child in next {pending.append((child,depth+1,ancestor))}
        }
        // Stable spatial order is useful for a person who knows where
        // something is. Keep menu order and structural order otherwise.
        if area == .controls {
            out.sort{a,b in
                if a.frame?.y != b.frame?.y {return (a.frame?.y ?? Int.max)<(b.frame?.y ?? Int.max)}
                if a.frame?.x != b.frame?.x {return (a.frame?.x ?? Int.max)<(b.frame?.x ?? Int.max)}
                return a.value.token<b.value.token
            }
        }
        return (out,limited)
    }

    static func setFrame(_ e:AXUIElement,to b:Box)->Receipt {
        guard b.valid,writable(e,kAXPositionAttribute),writable(e,kAXSizeAttribute) else {return .no("This window cannot be moved and resized.")}
        var pos=CGPoint(x:b.x,y:b.y), size=CGSize(width:b.w,height:b.h)
        guard let p=AXValueCreate(.cgPoint,&pos),let s=AXValueCreate(.cgSize,&size) else {return .no("Invalid window shape.")}
        let moved=AXUIElementSetAttributeValue(e,kAXPositionAttribute as CFString,p)
        guard moved == .success else {return .unknown("Check the position of the window. No retry was made.")}
        guard AXUIElementSetAttributeValue(e,kAXSizeAttribute as CFString,s) == .success else {
            return .unknown("Moved the window. Size could not be confirmed. Restore is available.")
        }
        guard let after=bounds(e) else {return .unknown("Check the window. Readback was unavailable.")}
        return after==b ? .observed("Window placed.") : .observed("App adjusted its frame to \(after.w) × \(after.h).")
    }
}
