import Foundation

// An isolated, functional desktop for learning the same controls. No external
// windows, global key listener, saved documents, network or real clipboard.
class Practice:SelectionPort {
    var practice:Bool {true}
    var trusted=true
    var appIndex=0
    var secure=false
    var foregroundID:Int32 { Int32(200+appIndex) }
    var rect=Box(0,0,960,460)
    var displays:[Display]?=nil
    var apps=["Notebook","Calculator","Light table","Reading room"]
    var focus="Body"
    var revision=0
    var text="A place for an idea."
    var scratch=""
    var selected=false
    var bold=false
    var size=0
    var folder="One note"
    var value="0"
    var held:Int?
    var op:String?
    var startNumber=true
    var star=Point(470,160)
    var starBright=false
    var pointer=Point(480,160)
    var lines=0
    var tile=Tile.full
    private var undo=[(String,Bool,Int)]()
    var onUpdate:(()->Void)?
    var traceForTests=false
    var calls=[Intent]()
    var controllerIndex=0
    var waitForAction=false
    var deferred:((Receipt)->Void)?
    var waitForRead=false
    var readBack:((Observation)->Void)?
    var screen:Display {Display(id:10,title:"Practice screen",bounds:rect)}
    var name:String {apps[appIndex]}
    func target()->Target? {
        guard trusted else{return nil}
        return Target(app:"practice.\(appIndex)",name:name,pid:foregroundID,window:"\(revision)",focus:focus,secure:secure,frame:rect,displays:displays ?? [screen])
    }
    func catalog()->[Application] {
        apps.indices.map{Application(id:"practice.\($0)",title:apps[$0],running:true,token:$0)}
    }
    func controlTitles(_ area:Area)->[String] {
        if area == .windows {return [name]}
        if area == .menus {return appIndex==0 ? ["Select all","Copy","Bold","Larger","Undo"]:["Reset"]}
        if area == .focused {return appIndex==0 ? ["Select all"]:["Reset"]}
        switch appIndex {
        case 0:return ["Select all","Bold","Larger","Clear","Undo"]
        case 1:return ["7","8","9","÷","4","5","6","×","1","2","3","−","Clear","0","=","+"]
        case 2:return ["Light","Center","Left","Right","Reset"]
        default:return ["Next line","Previous line","Top","Last line"]
        }
    }
    func controlFrames(_ area:Area)->[Box] {
        let keys=controlTitles(area)
        guard !keys.isEmpty else{return []}
        if area == .windows {return [rect]}
        let columns=keys.count==16 ? 4:keys.count
        let height=keys.count==16 ? min(55,max(30,(rect.h-128)/4)):42
        let width=keys.count==16 ? min(130,max(50,(rect.w-80)/columns)):min(144,max(40,(rect.w-80)/columns))
        let left=rect.x+(rect.w-width*columns)/2
        let top=rect.y+rect.h-height*(keys.count/columns)-20
        return keys.indices.map {i in
            Box(left+(i%columns)*width+3,top+(i/columns)*height+3,width-6,height-6)
        }
    }
    func entries(_ area:Area)->[Control] {
        let labels=controlTitles(area),frames=controlFrames(area)
        return labels.indices.map{i in
            Control(token:i,label:labels[i],role:area == .windows ? "Window":"Button",
                    verb:area == .windows ? "Raise":"Press",frame:frames[i],group:name,key:"\(appIndex).\(i)")
        }
    }
    func read(_ area:Area,for target:Target,then:@escaping (Observation)->Void){
        guard !target.secure,target==self.target() else{then(Observation([]));return}
        if waitForRead {readBack=then;return}
        then(Observation(entries(area),"Practice only."))
    }
    func stillHere(_ item:Control,in area:Area,at t:Target)->Bool {
        trusted && !t.secure && target()==t && entries(area).contains(item)
    }
    private func save(){
        undo.append((text,bold,size))
        undo=Array(undo.suffix(32))
    }
    private func type(_ s:String){
        if appIndex==0 {save();text=selected ? s : text+s;selected=false}
        else if appIndex==1 { for c in s where c.isNumber {button(String(c))} }
    }
    func button(_ s:String) {
        switch appIndex {
        case 0:
            switch s {
            case "Select all":selected=true
            case "Copy":if selected {scratch=text}
            case "Bold":save();bold.toggle()
            case "Larger":save();size=(size+1)%5
            case "Clear":save();text="";selected=false
            case "Undo":if let prev=undo.popLast(){text=prev.0;bold=prev.1;size=prev.2;selected=false}
            default:break
            }
        case 1:
            if let d=Int(s),(0...9).contains(d) {
                if startNumber || value=="0" {value=""}
                if value.count<8 {value.append(s)}
                startNumber=false
            } else if ["Clear","Reset"].contains(s) {held=nil;op=nil;value="0";startNumber=true}
            else if let current=Int(value) {
                if let left=held,let op=op {
                    let number:Double
                    switch op {
                    case "+":number=Double(left)+Double(current)
                    case "−":number=Double(left)-Double(current)
                    case "×":number=Double(left)*Double(current)
                    default:number=Double(left)/Double(current)
                    }
                    if number.isFinite && abs(number)<1e12 {
                        value=number.rounded()==number ? String(Int(number)):String(format:"%.5g",number)
                    } else {value="Error"}
                }
                held=s=="=" ? nil:Int(value);op=s=="=" ? nil:s;startNumber=true
            }
        case 2:
            if s=="Light"{starBright.toggle()}
            if s=="Left"{star.x=max(10,star.x-30)}
            if s=="Right"{star.x=min(rect.w-10,star.x+30)}
            if ["Center","Reset"].contains(s){star=Point(rect.w/2,rect.h/2);starBright=false}
        default:
            if s=="Next line"{lines=min(20,lines+1)}
            if s=="Previous line"{lines=max(0,lines-1)}
            if ["Top","Reset"].contains(s){lines=0}
            if s=="Last line"{lines=20}
        }
        onUpdate?()
    }
    private(set) var selectionReads=0
    private(set) var replacementCount=0
    func loadCredits(_ example:String){
        guard appIndex==0,!secure,plainRewrite(example) else{return}
        save();text=example;selected=true;focus="Body";revision+=1
        onUpdate?()
    }
    func selectedText(at t:Target,checking expected:Selection?)->Selection?{
        guard appIndex==0,selected,focus=="Body",!secure,target()==t else{return nil}
        if let old=expected {
            guard old.target==t,old.start==0,text.utf16.count==old.text.utf16.count else{return nil}
        }
        selectionReads+=1
        return Selection(t,0,text)
    }
    func rewrite(_ old:Selection,with text:String)->Receipt{
        guard plainRewrite(text),!sameUnits(text,old.text),
              selectedText(at:old.target,checking:old)==old else{return .no("Practice selection changed.")}
        save()
        self.text=text;selected=true;replacementCount+=1
        onUpdate?()
        return .observed("The practice selection was replaced.")
    }
    func act(_ intent:Intent,at t:Target,then:@escaping (Receipt)->Void) {
        guard t==target(),trusted else{then(.no("Stale practice target."));return}
        if waitForAction {deferred=then;return}
        switch intent {
        case let .use(c,area):
            guard entries(area).contains(c) else{then(.no("Practice control changed."));return}
            button(c.label)
        case let .open(a):
            guard catalog().contains(a) else{then(.no("App changed."));return}
            appIndex=a.token;focus="Body";revision+=1;selected=false
        case let .text(v):type(v)
        case let .key(k):
            switch k {
            case Stroke("A",.command):button("Select all")
            case Stroke("B",.command):button("Bold")
            case Stroke("Z",.command):button("Undo")
            case Stroke("C",.command):button("Copy")
            case Stroke("V",.command):type(scratch)
            case Stroke("Tab"):focus=focus=="Body" ? "Toolbar":"Body"
            case Stroke("Delete"):if appIndex==0 {save();if selected{text=""}else if !text.isEmpty{text.removeLast()};selected=false}
            case Stroke("Return"):if appIndex==1{button("=")}else{type("\n")}
            case Stroke("Space"):type(" ")
            case Stroke("Up"):button("Previous line")
            case Stroke("Down"):button("Next line")
            default:
                if k.mods==[] && k.key.count==1{type(k.key.lowercased())}
            }
        case let .scroll(d,n):lines=max(0,min(20,lines+(d == .up || d == .left ? -n:n)))
        case let .tile(mode):tile=mode
        case let .mouse(m,p,q):
            guard rect.contains(p),q.map({rect.contains($0)}) ?? true else{then(.no("Outside the practice screen."));return}
            pointer=Point((q ?? p).x-rect.x,(q ?? p).y-rect.y)
            if m != .move {
                if let i=controlFrames(.controls).firstIndex(where:{$0.contains(p)}),m != .drag {button(controlTitles(.controls)[i])}
                else if appIndex==2 {star=pointer;if m == .double || m == .secondary {starBright.toggle()}}
            }
        }
        if traceForTests {calls.append(intent)}
        onUpdate?()
        then(.observed("Practice · "+intent.title))
    }
}
