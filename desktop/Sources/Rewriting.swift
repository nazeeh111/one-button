import Foundation
import JavaScriptCore

// A separate capability. General control discovery never reads a text value.
// Implementations must re-read both the anchored selection and the target
// before a request. Swift String equality alone equates canonically equivalent
// strings, which is too weak for document edits.
func sameUnits(_ a:String,_ b:String)->Bool {a.utf16.elementsEqual(b.utf16)}
func plainRewrite(_ text:String)->Bool {
    guard !text.isEmpty,text.utf16.count<=4096 else{return false}
    return text.unicodeScalars.allSatisfy{c in
        switch c.value{
        case 9,10,13:return true
        case 0...8,11,12,14...31,127...159,0x2028...0x202e,0x2066...0x2069:return false
        default:return true
        }
    }
}
struct Selection: Equatable {
    let target:Target
    let start:Int
    let text:String
    init?(_ t:Target,_ first:Int,_ value:String){
        guard !t.secure,t.pid>0,first>=0,first<=Int.max-4096,plainRewrite(value) else{return nil}
        target=t;start=first;text=value
    }
    static func ==(a:Selection,b:Selection)->Bool{
        a.target==b.target && a.start==b.start && sameUnits(a.text,b.text)
    }
}
protocol SelectionPort:DesktopPort {
    func selectedText(at t:Target,checking expected:Selection?) -> Selection?
    func rewrite(_ old:Selection,with text:String) -> Receipt
}
struct Recovery {
    let after:Selection
    let original:String
}
struct RewriteItem: Decodable {
    let id:String
    let title:String
    let detail:String
    let draft:String?
    let control:Int?
}
struct RewriteRequest: Decodable {
    let kind:String
    let index:Int?
    let after:String?
    let library:String?
    let changed:Int?
    let missing:Int?
    let remaining:Int?
    let parts:Int?
    let number:Int?
}
struct RewriteFrame: Decodable {
    let serial:Int
    let key:String
    let title:String
    let note:String
    let original:String
    let proposed:String
    let emphasis:String
    let line:Int
    let maximum:Int
    let items:[RewriteItem]
    let effect:RewriteRequest?
    let review:Bool
    let words:Bool?
    let tools:String?
    let quick:String?
}
struct QuickHint:Decodable {
    let index:Int
    let slot:Int
    let reason:String
    let kind:String
}
extension ViewPage {
    mutating func wording(_ frame:RewriteFrame){
        guard frame.words==true else{return}
        let text=frame.proposed
        switch frame.key {
        case "large":largeMessage=true
        case "writing","groupsInput","letters":messageLabel="Writing"
        case "read","sample","personal":messageLabel=frame.title
        case "scope","pair","revision","individual":messageLabel="Preview"
        case "words":messageLabel="My words"
        default:if frame.review {messageLabel="Review"}
        }
        if text.isEmpty {
            messageText=frame.key=="words" ? "Choose a message or write your own.":frame.title
        }else if messageLabel=="Writing",text.count>160 {
            messageText="…"+String(text.suffix(160))
        }else {messageText=text}
    }
}
private struct RewriteReply:Decodable {
    let ok:Bool
    let frame:RewriteFrame?
    let library:String?
    let text:String?
    let catalog:[[String]]?
    let hint:QuickHint?
    let quick:String?
}

// A private interpreter, with no native callbacks or access to host APIs.
// The only script is a built-in resource. No document, recipe, input or
// label ever enters evaluateScript. All messages are plain JSON arguments.
final class RewriteRuntime {
    private let context:JSContext
    private let bridge:JSValue
    init?(bundled script:URL?) {
        guard let path=script,let source=try? String(contentsOf:path,encoding:.utf8),
              let ctx=JSContext(),let fn=ctx.evaluateScript(source),
              ctx.exception==nil,fn.isObject else{return nil}
        context=ctx
        bridge=fn
    }
    private func call(_ data:[String:Any])->RewriteReply? {
        guard JSONSerialization.isValidJSONObject(data),
              let bytes=try? JSONSerialization.data(withJSONObject:data),
              let argument=String(data:bytes,encoding:.utf8) else{return nil}
        context.exception=nil
        guard let result=bridge.call(withArguments:[argument]),context.exception==nil,result.isString,
              let raw=result.toString(),raw.utf8.count<=512000,
              let value=try? JSONDecoder().decode(RewriteReply.self,from:Data(raw.utf8)),value.ok else{return nil}
        return value
    }
    func check(_ library:String) -> String? {call(["op":"canonical","library":library])?.library}
    func words(_ text:String,shelf:RewriteShelf,writer:Bool,voice:Bool)->RewriteFrame? {
        guard shelf.personal else{return nil}
        return call(["op":"words","text":text,"library":shelf.value,"temporary":shelf.temporary,
                     "protected":shelf.protected,"writing":writer,"voice":voice])?.frame
    }
    func quickMenu(_ stored:String?)->RewriteFrame?{
        var packet:[String:Any]=["op":"quick"]
        if let value=stored {packet["quick"]=value}
        return call(packet)?.frame
    }
    func approved(_ stored:String,_ label:String)->String?{
        call(["op":"observed","quick":stored,"label":label])?.quick
    }
    func hint(_ stored:String,_ labels:[String],tree:AccessPlan,step:Int,extra:Int,policy:PlanPolicy)->QuickHint?{
        guard labels.count>5,labels.count<=256,
              let earliest=tree.earliestQuickSlot(step:step,extra:extra,policy:policy) else{return nil}
        let timing=tree.paths(step:step,extra:extra)
        guard timing.count==labels.count else{return nil}
        let paths=timing.indices.map{[tree.path(to:$0).first ?? -1,timing[$0].ms]}
        let slots=tree.children.indices.map{AccessPlan.selectCost($0+1,step,extra)}
        guard let hint=call(["op":"hint","quick":stored,"labels":labels,"paths":paths,"slots":slots,
                             "step":step,"earliest":earliest])?.hint,
              labels.indices.contains(hint.index),hint.slot>=earliest,hint.slot<=slots.count else{return nil}
        return hint
    }
    func openTools(_ labels:[String],library:String?,partial:Bool)->RewriteFrame?{
        var packet:[String:Any]=["op":"tools","labels":labels,"partial":partial]
        if let value=library {packet["library"]=value}
        return call(packet)?.frame
    }
    func passage(_ text:String)->RewriteFrame?{call(["op":"passage","text":text])?.frame}
    func checkWords(_ raw:String)->String?{call(["op":"messages","library":raw])?.library}
    func catalog(_ value:String)->[[String]]?{call(["op":"catalog","library":value])?.catalog}
    func removing(_ value:String,_ index:Int)->String?{call(["op":"remove","index":index,"library":value])?.library}
    func sample()->String? {call(["op":"sample"])?.text}
    func open(_ text:String,library:String,step:Int,mode:String="time")->RewriteFrame? {
        call(["op":"open","text":text,"library":library,"step":step,"mode":mode])?.frame
    }
    func pick(_ id:String,_ serial:Int)->RewriteFrame?{
        call(["op":"select","id":id,"serial":serial])?.frame
    }
    func finish(_ ok:Bool,_ serial:Int)->RewriteFrame?{
        call(["op":"finish","serial":serial,"ok":ok])?.frame
    }
    func clear(){_ = call(["op":"clear"])}
}

// The library is distinct from the existing settings file so that upgrading
// does not require rewriting or copying a single existing profile.
final class RewriteShelf {
    static let blank="{\"format\":\"one-button.rewrites/1\",\"recipes\":[]}"
    static let noMessages="{\"format\":\"one-button.messages/1\",\"entries\":[]}"
    let personal:Bool
    var temporary:Bool{file==nil}
    private var limit:Int{personal ? 524288:65536}
    private let file:URL?
    private func validate(_ input:String,_ runtime:RewriteRuntime)->String?{
        personal ? runtime.checkWords(input):runtime.check(input)
    }
    private var original:Data?
    private(set) var protected=false
    private(set) var value=RewriteShelf.blank
    private func read(_ path:URL) throws->Data{
        let attributes=try FileManager.default.attributesOfItem(atPath:path.path)
        guard (attributes[.type] as? FileAttributeType) == .typeRegular,
              let n=attributes[.size] as? NSNumber,n.intValue<=limit else {throw Profile.Issue.invalid}
        return try Data(contentsOf:path)
    }
    init(at url:URL?,runtime:RewriteRuntime,personal:Bool=false){
        self.personal=personal
        file=url
        if personal {value=Self.noMessages}
        guard let path=url,FileManager.default.fileExists(atPath:path.path) else{return}
        do{
            let raw=try read(path)
            guard let input=String(data:raw,encoding:.utf8),let canonical=validate(input,runtime) else {throw Profile.Issue.invalid}
            value=canonical
            original=raw
        }catch{protected=true}
    }
    func update(_ proposed:String,runtime:RewriteRuntime)throws {
        guard !protected,let canonical=validate(proposed,runtime),sameUnits(canonical,proposed),
              canonical.utf8.count<=limit else{throw Profile.Issue.invalid}
        if let path=file {
            let fm=FileManager.default
            let directory=path.deletingLastPathComponent()
            try fm.createDirectory(at:directory,withIntermediateDirectories:true,attributes:[.posixPermissions:0o700])
            do {
                let attrs=try fm.attributesOfItem(atPath:directory.path)
                guard (attrs[.type] as? FileAttributeType) == .typeDirectory else{throw Profile.Issue.invalid}
                let found:Data?
                if (try? fm.attributesOfItem(atPath:path.path)) != nil {found=try read(path)}
                else {found=nil}
                guard found==original else{throw Profile.Issue.stale}
                let bytes=Data(canonical.utf8)
                try bytes.write(to:path,options:.atomic)
                guard try read(path)==bytes else{throw Profile.Issue.stale}
                original=bytes
            }catch{protected=true;throw error}
        }
        value=canonical
    }
}
