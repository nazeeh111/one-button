import Cocoa
import Carbon.HIToolbox

// Register only the one chosen accelerator. No global event tap and no
// keystroke stream. Release the registration on setup, sleep and quit.
final class SwitchInput {
    static let names=["F13","Space","Return","1","F18","F19","⌥Space"]
    private var registration:EventHotKeyRef?
    private var handler:EventHandlerRef?
    private static let signature:OSType=0x4F42544E
    private var generation:UInt32=0
    private(set) var name=""
    var changed:((Bool)->Void)?
    func attach(_ name:String)->Bool {
        detach()
        guard Self.names.contains(name),let key=Stroke.codes[name=="⌥Space" ? "Space":name] else{return false}
        var specs=[
            EventTypeSpec(eventClass:OSType(kEventClassKeyboard),eventKind:UInt32(kEventHotKeyPressed)),
            EventTypeSpec(eventClass:OSType(kEventClassKeyboard),eventKind:UInt32(kEventHotKeyReleased))
        ]
        let raw=Unmanaged.passUnretained(self).toOpaque()
        let status=InstallEventHandler(GetApplicationEventTarget(),{ _,event,ref in
            guard let event=event,let ref=ref else {return OSStatus(eventNotHandledErr)}
            let owner=Unmanaged<SwitchInput>.fromOpaque(ref).takeUnretainedValue()
            var id=EventHotKeyID()
            guard GetEventParameter(event,EventParamName(kEventParamDirectObject),EventParamType(typeEventHotKeyID),nil,
                                    MemoryLayout<EventHotKeyID>.size,nil,&id)==noErr,
                id.signature==SwitchInput.signature,id.id==owner.generation else {return OSStatus(eventNotHandledErr)}
            let kind=GetEventKind(event)
            owner.changed?(kind==UInt32(kEventHotKeyPressed))
            return noErr
        },2,&specs,raw,&handler)
        guard status==noErr else {return false}
        generation &+= 1
        let id=EventHotKeyID(signature:Self.signature,id:generation)
        let registered=RegisterEventHotKey(UInt32(key),name=="⌥Space" ? UInt32(optionKey):0,id,GetApplicationEventTarget(),0,&registration)
        guard registered==noErr else {detach();return false}
        self.name=name
        return true
    }
    func detach() {
        if let reg=registration { UnregisterEventHotKey(reg) }
        if let h=handler { RemoveEventHandler(h) }
        registration=nil;handler=nil;name=""
    }
    deinit {detach()}
}

enum Input {
    static func flags(_ modifiers:Mods)->CGEventFlags {
        var result=CGEventFlags()
        if modifiers.contains(.option){result.insert(.maskAlternate)}
        if modifiers.contains(.control){result.insert(.maskControl)}
        if modifiers.contains(.command){result.insert(.maskCommand)}
        if modifiers.contains(.shift){result.insert(.maskShift)}
        return result
    }
    static func key(_ stroke:Stroke)->[CGEvent]? {
        guard let code=Stroke.codes[stroke.key],(0..<16).contains(stroke.mods.rawValue),
              let down=CGEvent(keyboardEventSource:nil,virtualKey:code,keyDown:true),
              let up=CGEvent(keyboardEventSource:nil,virtualKey:code,keyDown:false) else{return nil}
        down.flags=flags(stroke.mods);up.flags=flags(stroke.mods)
        return [down,up]
    }
    static func text(_ s:String)->[CGEvent]? {
        guard (1...512).contains(s.utf16.count),s.unicodeScalars.allSatisfy({!CharacterSet.controlCharacters.contains($0) && !CharacterSet.newlines.contains($0)}) else{return nil}
        // Split at extended grapheme boundaries for applications with small
        // event buffers. No Return, clipboard operations or synthetic submit.
        var chunks=[[UInt16]](),piece=[UInt16]()
        for ch in s {
            let next=Array(String(ch).utf16)
            guard next.count<=16 else{return nil}
            if piece.count+next.count>16 {chunks.append(piece);piece=[]}
            piece.append(contentsOf:next)
        }
        if !piece.isEmpty {chunks.append(piece)}
        var output=[CGEvent]()
        for chunk in chunks {
            for down in [true,false] {
                guard let event=CGEvent(keyboardEventSource:nil,virtualKey:0,keyDown:down) else{return nil}
                event.flags=[]
                chunk.withUnsafeBufferPointer{ event.keyboardSetUnicodeString(stringLength:chunk.count,unicodeString:$0.baseAddress!) }
                output.append(event)
            }
        }
        return output
    }
    static func pointer(_ button:MouseButton,_ point:Point,_ dest:Point?)->[CGEvent]? {
        guard (button == .drag)==(dest != nil) else{return nil}
        var events=[CGEvent]()
        let secondary=button == .secondary
        let physical:CGMouseButton=secondary ? .right:.left
        let mods:CGEventFlags=button == .command ? .maskCommand:button == .shift ? .maskShift:[]
        func add(_ kind:CGEventType,_ p:CGPoint,_ count:Int64=1)->Bool {
            guard let evt=CGEvent(mouseEventSource:nil,mouseType:kind,mouseCursorPosition:p,mouseButton:physical) else {return false}
            evt.setIntegerValueField(.mouseEventClickState,value:count)
            evt.flags=mods
            events.append(evt)
            return true
        }
        let start=CGPoint(x:point.x,y:point.y)
        guard add(.mouseMoved,start,0) else{return nil}
        if button == .move {return events}
        for i in 1...(button == .double ? 2:1){
            guard add(secondary ? .rightMouseDown:.leftMouseDown,start,Int64(i)) else{return nil}
            var end=start
            if let d=dest {
                end=CGPoint(x:d.x,y:d.y)
                for k in 1...24 {
                    let v=Double(k)/24.0
                    let p=CGPoint(x:start.x+(end.x-start.x)*v,y:start.y+(end.y-start.y)*v)
                    guard add(.leftMouseDragged,p) else{return nil}
                }
            }
            guard add(secondary ? .rightMouseUp:.leftMouseUp,end,Int64(i)) else{return nil}
        }
        return events
    }
    static func scroll(_ direction:Direction,_ lines:Int)->CGEvent? {
        guard [1,5,15].contains(lines) else{return nil}
        let x=direction == .left ? lines : direction == .right ? -lines : 0
        let y=direction == .up ? lines : direction == .down ? -lines : 0
        return CGEvent(scrollWheelEvent2Source:nil,units:.line,wheelCount:2,wheel1:Int32(y),wheel2:Int32(x),wheel3:0)
    }
}
