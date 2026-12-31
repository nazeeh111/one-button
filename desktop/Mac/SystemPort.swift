import AppKit
import ApplicationServices

enum Geometry {
    static var zero:CGFloat {NSScreen.screens.first?.frame.maxY ?? 0}
    static func screen(_ rect:NSRect)->Box {
        Box(Int(rect.minX),Int(zero-rect.maxY),Int(rect.width),Int(rect.height))
    }
    static func native(_ box:Box)->NSRect {
        NSRect(x:CGFloat(box.x),y:zero-CGFloat(box.y+box.h),width:CGFloat(box.w),height:CGFloat(box.h))
    }
    static var displays:[Display] {
        NSScreen.screens.enumerated().map{ i,s in
            let id=(s.deviceDescription[NSDeviceDescriptionKey("NSScreenNumber")] as? NSNumber)?.uint32Value ?? UInt32(i)
            return Display(id:id,title:"\(i+1) · "+s.localizedName,bounds:screen(s.frame))
        }
    }
    static func adjusted(_ source:Box,_ mode:Tile,_ visible:[Box],restore:Box?)->Box? {
        guard source.valid,!visible.isEmpty else{return nil}
        let n=visible.firstIndex(where:{$0.contains(source.mid)}) ?? visible.firstIndex(where:{$0.hit(source)}) ?? 0
        let area=visible[mode == .next ? (n+1)%visible.count:n]
        switch mode {
        case .left:return Box(area.x,area.y,area.w/2,area.h)
        case .right:return Box(area.x+area.w/2,area.y,area.w-area.w/2,area.h)
        case .full:return area
        case .restore:guard let previous=restore,visible.contains(where:{$0.hit(previous)}) else{return nil};return previous
        case .next,.center,.smaller:
            guard mode != .next || visible.count>1 else{return nil}
            let w=min(area.w,mode == .smaller ? max(300,source.w*4/5) : source.w)
            let h=min(area.h,mode == .smaller ? max(220,source.h*4/5) : source.h)
            return Box(area.mid.x-w/2,area.mid.y-h/2,w,h)
        }
    }
}

final class SystemPort:SelectionPort {
    var practice:Bool {false}
    var trusted:Bool {AXIsProcessTrusted()}
    var foregroundID:Int32 {NSWorkspace.shared.frontmostApplication?.processIdentifier ?? 0}
    var suppressOverlays:(()->Void)?
    var reserved: String=""
    private var previousPID:Int32=0
    private var lastWindow:AXUIElement?
    private var lastFocus:AXUIElement?
    private var winGeneration=0, focusGeneration=0
    private var lastRect:(AXUIElement,Box)?
    private var readGeneration=0
    private var controls=[Int:AX.Object]()
    private var appURLs=[Int:(Application,URL,Int32)]()
    private let reader=DispatchQueue(label:"OneButton.accessibility",qos:.userInitiated)
    private let denied:Set<String>=["com.apple.loginwindow","com.apple.SecurityAgent","com.apple.AuthorizationHost","com.apple.LocalAuthentication.UIAgent","com.apple.UserNotificationCenter"]
    private func identity(_ l:AXUIElement?,_ r:AXUIElement?)->Bool {
        guard let l=l,let r=r else{return l==nil && r==nil}
        return CFEqual(l,r)
    }
    func target()->Target? {
        guard trusted,let current=NSWorkspace.shared.frontmostApplication,
              current.processIdentifier != getpid(),!current.isTerminated else{return nil}
        let pid=current.processIdentifier
        let app=current.bundleIdentifier ?? "application.\(pid)"
        let root=AX.tune(AXUIElementCreateApplication(pid))
        let win=AX.element(root,kAXFocusedWindowAttribute)
        let focused=AX.element(root,kAXFocusedUIElementAttribute)
        if previousPID != pid || !identity(win,lastWindow){winGeneration+=1}
        if previousPID != pid || !identity(focused,lastFocus){focusGeneration+=1}
        previousPID=pid;lastWindow=win;lastFocus=focused
        let locked=denied.contains(app) || (focused.map(AX.secure) ?? false)
        let bound=win.flatMap{AX.bounds($0)}
        guard current.isActive,foregroundID==pid else {return nil}
        return Target(app:app,name:cleanLabel(current.localizedName ?? app),pid:pid,window:win==nil ? "none":"\(winGeneration)",
                      focus:focused==nil ? "none":"\(focusGeneration)",secure:locked,frame:bound,displays:Geometry.displays)
    }

    func catalog()->[Application] {
        guard trusted else{return []}
        appURLs.removeAll()
        var data=[(String,String,URL,Int32)](),present=Set<String>()
        for a in NSWorkspace.shared.runningApplications where a.processIdentifier != getpid() && a.activationPolicy == .regular && !a.isTerminated {
            guard let id=a.bundleIdentifier,let url=a.bundleURL,!denied.contains(id),!present.contains(id) else {continue}
            present.insert(id)
            data.append((id,cleanLabel(a.localizedName ?? id),url,a.processIdentifier))
        }
        let directories=["/Applications","/Applications/Utilities","/System/Applications","/System/Applications/Utilities",
                         FileManager.default.homeDirectoryForCurrentUser.appendingPathComponent("Applications").path]
        for p in directories {
            let folder=URL(fileURLWithPath:p,isDirectory:true)
            let urls=(try? FileManager.default.contentsOfDirectory(at:folder,includingPropertiesForKeys:[.isSymbolicLinkKey],options:.skipsHiddenFiles)) ?? []
            for url in urls where url.pathExtension.lowercased()=="app" && data.count<500 {
                guard (try? url.resourceValues(forKeys:[.isSymbolicLinkKey]))?.isSymbolicLink==false,
                      let bundle=Bundle(url:url),let id=bundle.bundleIdentifier,id != Bundle.main.bundleIdentifier,!denied.contains(id),
                      !present.contains(id) else {continue}
                let name=(bundle.object(forInfoDictionaryKey:"CFBundleDisplayName") as? String) ?? url.deletingPathExtension().lastPathComponent
                data.append((id,cleanLabel(name),url,0));present.insert(id)
            }
        }
        data.sort{$0.1.localizedStandardCompare($1.1) == .orderedAscending}
        return data.enumerated().map{i,record in
            let item=Application(id:record.0,title:record.1,running:record.3 != 0,token:i)
            appURLs[i]=(item,record.2,record.3)
            return item
        }
    }
    func read(_ area:Area,for target:Target,then:@escaping (Observation)->Void){
        controls.removeAll()
        readGeneration+=1
        guard self.target()==target,!target.secure else{then(Observation([],"Check the active app."));return}
        let gen=readGeneration,win=lastWindow,focus=lastFocus
        reader.async { [weak self] in
            guard self != nil else{return}
            let (found,limited)=AX.collect(area,pid:target.pid,window:win,focus:focus)
            DispatchQueue.main.async { [weak self] in
                guard let self=self,self.readGeneration==gen else{return}
                guard self.target()==target else{then(Observation([],"The destination changed."));return}
                self.controls=Dictionary(uniqueKeysWithValues:found.map{($0.value.token,$0)})
                let detail=limited ? "Partial list. Try the grid for other items." :
                    found.isEmpty ? "This app exposes no matching controls. Try keys or the pointer.":"\(found.count) actions in "+target.name
                then(Observation(found.map{$0.value},detail,partial:limited))
            }
        }
    }
    private func isHit(_ p:Point,_ t:Target)->Bool {
        guard t.displays.contains(where:{$0.bounds.contains(p)}) else{return false}
        var hit:AXUIElement?
        let system=AX.tune(AXUIElementCreateSystemWide())
        let error=AXUIElementCopyElementAtPosition(system,Float(p.x),Float(p.y),&hit)
        if error == .success,let e=hit {
            guard AX.pid(e)==t.pid,!AX.secure(e) else{return false}
            if let win=lastWindow,let owner=AX.element(e,kAXWindowAttribute),!CFEqual(win,owner){return false}
            return true
        }
        // A canvas may have no hit-testable child. A point inside a
        // known focused window can still be posted only to that process.
        return t.frame?.contains(p)==true && error == .noValue
    }
    func stillHere(_ item:Control,in area:Area,at t:Target)->Bool {
        guard trusted,!t.secure,target()==t,let ref=controls[item.token],ref.value==item else{return false}
        return ref.stillApplies(in:t.pid) && target()==t
    }
    func act(_ intent:Intent,at t:Target,then:@escaping (Receipt)->Void){
        guard trusted, target()==t,!denied.contains(t.app) else {then(.no("App or permission changed. Check again."));return}
        if case let .open(a)=intent {
            guard let (chosen,url,pid)=appURLs[a.token],chosen==a, Bundle(url:url)?.bundleIdentifier==a.id else {
                then(.no("The selected app moved or changed."));return
            }
            if a.running {
                guard let current=NSRunningApplication(processIdentifier:pid),current.bundleIdentifier==a.id,
                      current.bundleURL==url,!current.isTerminated else {then(.no("App closed. Choose it again."));return}
                guard current.activate(options:[]) else{then(.no("The app could not be activated."));return}
                activated(a.id,then:then)
            }else {
                guard NSRunningApplication.runningApplications(withBundleIdentifier:a.id).isEmpty else{then(.no("App started. Check the list again."));return}
                NSWorkspace.shared.openApplication(at:url,configuration:NSWorkspace.OpenConfiguration()){app,error in
                    DispatchQueue.main.async {
                        if app?.bundleIdentifier==a.id && error==nil { self.activated(a.id,then:then) }
                        else {then(.unknown("Launch could not be confirmed. Check the Dock."))}
                    }
                }
            }
            return
        }
        guard !t.secure || intent == .key(Stroke("Tab")) || intent == .key(Stroke("Escape")) else {
            then(.no("Protected field. No action sent."));return
        }
        suppressOverlays?()
        guard target()==t else{then(.no("The destination changed."));return}
        switch intent {
        case let .use(c,_):
            guard let ref=controls[c.token],ref.value==c,ref.stillApplies(in:t.pid),target()==t else {
                then(.no("Control moved or changed. Scan again."));return
            }
            controls.removeAll()
            let result:AXError
            if ref.op=="focus" {
                result=AXUIElementSetAttributeValue(ref.node,kAXFocusedAttribute as CFString,kCFBooleanTrue)
            }else {result=AXUIElementPerformAction(ref.node,ref.op as CFString)}
            if result == .success {
                if ref.op=="focus" && (AX.attr(ref.node,kAXFocusedAttribute) as? Bool)==true {then(.observed("Field focused."))}
                else {then(.sent("Requested "+c.verb.lowercased()+". Check the result."))}
            }else if result == .cannotComplete { then(.unknown("No reply from the app. Inspect it before trying again.")) }
            else {then(.no("The app declined this action."))}
        case let .tile(mode):
            let prior=lastRect
            guard let win=lastWindow,let bounds=t.frame else {then(.no("No adjustable window."));return}
            let saved=prior.flatMap{CFEqual($0.0,win) ? $0.1:nil}
            guard let next=Geometry.adjusted(bounds,mode,NSScreen.screens.map{Geometry.screen($0.visibleFrame)},restore:saved) else {
                then(.no("No matching display or previous size."));return
            }
            lastRect=(win,bounds)
            then(AX.setFrame(win,to:next))
        case let .key(k):
            guard reserved != k.label && !(reserved=="⌥Space" && k==Stroke("Space",.option)) else{then(.no("That key is your switch. Choose another binding."));return}
            guard t.window != "none" || t.focus != "none" else {then(.no("Choose an app window first."));return}
            guard let sequence=Input.key(k) else {then(.no("Unknown key."));return}
            post(sequence,t,"Key sent",then:then)
        case let .text(s):
            guard let f=lastFocus,!AX.secure(f),let events=Input.text(s),
                  AX.pid(f)==t.pid else{then(.no("Focus an editable field first."));return}
            if AX.writable(f,kAXSelectedTextAttribute) {
                guard target()==t else{then(.no("Focus changed. Draft kept."));return}
                let r=AXUIElementSetAttributeValue(f,kAXSelectedTextAttribute as CFString,s as CFString)
                if r == .success {then(.sent("Requested insertion. Check the text."))}
                else if r == .cannotComplete {then(.unknown("Insertion unconfirmed. Draft kept. Inspect before retrying."))}
                else {then(.no("This app declined the edit. Draft kept."))}
            }else {
                guard [kAXTextFieldRole,kAXTextAreaRole,kAXComboBoxRole,"AXSearchField"].contains(AX.role(f)) ||
                      AX.writable(f,kAXValueAttribute) else{then(.no("No editable field detected. Draft kept."));return}
                post(events,t,"Text sent",then:then)
            }
        case let .mouse(m,start,end):
            guard isHit(start,t),end.map({isHit($0,t)}) ?? true,let events=Input.pointer(m,start,end) else{
                then(.no("Point inside the focused app. No mouse action sent."));return
            }
            post(events,t,"Pointer action sent",then:then)
        case let .scroll(d,n):
            guard let position=CGEvent(source:nil)?.location,
                  isHit(Point(Int(position.x),Int(position.y)),t),let event=Input.scroll(d,n) else{
                then(.no("Use Move only to place the pointer in the app."));return
            }
            event.location=position
            post([event],t,"Scroll sent",then:then)
        case .open:break
        }
    }
    // Only the dedicated "Read selection" and "Review replacement"
    // paths request text. No AXValue, full document or clipboard is used.
    // Fail closed on multiple selections, protected fields and ambiguous
    // ranges. A generic AX client cannot promise atomicity or formatting.
    private func selectedRange(_ node:AXUIElement)->CFRange?{
        if let multiple=AX.attr(node,kAXSelectedTextRangesAttribute) {
            guard let selections=multiple as? [AnyObject],selections.count==1 else{return nil}
        }
        guard let range=AX.attr(node,kAXSelectedTextRangeAttribute),
              CFGetTypeID(range)==AXValueGetTypeID() else{return nil}
        var value=CFRange(location:0,length:0)
        guard AXValueGetValue(unsafeBitCast(range,to:AXValue.self),.cfRange,&value),
              value.location>=0,value.location<=Int.max-4096,(1...4096).contains(value.length) else{return nil}
        return value
    }
    private func textTarget(_ t:Target)->AXUIElement?{
        guard trusted,!t.secure,!denied.contains(t.app),t.focus != "none",t.window != "none",
              target()==t,let field=lastFocus,AX.pid(field)==t.pid,AX.enabled(field),!AX.secure(field),
              AX.role(field)==kAXTextAreaRole,AX.writable(field,kAXSelectedTextAttribute),
              (AX.attr(field,kAXFocusedAttribute) as? Bool)==true,
              (AX.attr(field,"AXHidden") as? Bool) != true else{return nil}
        return field
    }
    func selectedText(at t:Target,checking expected:Selection?)->Selection? {
        guard let f=textTarget(t),let span=selectedRange(f),!AX.secure(f) else{return nil}
        if let previous=expected {
            guard previous.target==t,previous.start==span.location,
                  previous.text.utf16.count==span.length else{return nil}
        }
        guard let text=AX.attr(f,kAXSelectedTextAttribute) as? String,text.utf16.count==span.length,
              let second=selectedRange(f),span.location==second.location,span.length==second.length,
              let after=textTarget(t),CFEqual(f,after) else{return nil}
        return Selection(t,span.location,text)
    }
    func rewrite(_ old:Selection,with text:String)->Receipt {
        let destination=old.target
        guard plainRewrite(text),!sameUnits(text,old.text),
              let current=selectedText(at:destination,checking:old),current==old,
              let field=textTarget(destination),
              let range=selectedRange(field),range.location==old.start,range.length==old.text.utf16.count,
              !AX.secure(field),foregroundID==destination.pid else{
            return .no("The selection changed or is unavailable. Nothing sent.")
        }
        let result=AXUIElementSetAttributeValue(field,kAXSelectedTextAttribute as CFString,text as CFString)
        guard result == .success else{return .unknown("Check the selection. Replacement unconfirmed. No retry.")}
        // A successful call often collapses the selection. Do not read an
        // arbitrary new selection to verify it. Check only the expected span.
        if let last=textTarget(destination),CFEqual(field,last),let span=selectedRange(last),
           span.location==old.start,span.length==text.utf16.count,
           let value=AX.attr(last,kAXSelectedTextAttribute) as? String,sameUnits(text,value),
           target()==destination {
            return .observed("Selected text matched the new wording. Check formatting.")
        }
        return .sent("Replacement requested. Inspect the result before continuing.")
    }
    private func activated(_ id:String,then:@escaping (Receipt)->Void){
        DispatchQueue.main.asyncAfter(deadline:.now()+0.25) {
            if NSWorkspace.shared.frontmostApplication?.bundleIdentifier==id {
                then(.observed("Switched apps."))
            } else {then(.unknown("Check the active app before continuing."))}
        }
    }
    private func post(_ events:[CGEvent],_ t:Target,_ message:String,then:@escaping (Receipt)->Void){
        guard target()==t,trusted,!events.isEmpty else {then(.no("The window changed. Check again."));return}
        // Pin to this PID, including releases. No switch state is held
        // while waiting for the user. A post is not a success receipt.
        for event in events {event.postToPid(t.pid)}
        then(.sent(message+". Check the result."))
    }
}
