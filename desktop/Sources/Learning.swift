import Foundation

// A route contains explicit, inspected choices made via this controller.
// No key listener records other activity. Text is a hole, never a value.
// The same actions can be interpreted in a different foreground app.
// Controls from a live AX snapshot are not portable and cannot be replayed.
enum Cue: Hashable, Codable {
    case key(String,Int)
    case scroll(String,Int)
    case tile(String)
    case write
    case chooseApp
    case chooseItem(String)
    case choosePoint
    init?(_ intent:Intent){
        switch intent {
        case let .key(k): self = .key(k.key,k.mods.rawValue)
        case let .scroll(dir,n): self = .scroll(dir.rawValue,n)
        case let .tile(tile): self = .tile(tile.rawValue)
        case .text: self = .write
        case .open: self = .chooseApp
        case let .use(_,area):self = .chooseItem(area.rawValue)
        case .mouse:self = .choosePoint
        }
    }
    var intent:Intent? {
        switch self {
        case let .key(value,flags):
            guard Stroke.codes[value] != nil,(0..<16).contains(flags) else {return nil}
            return .key(Stroke(value,Mods(rawValue:flags)))
        case let .scroll(label,n):
            guard let d=Direction(rawValue:label), [1,5,15].contains(n) else{return nil}
            return .scroll(d,n)
        case let .tile(label):
            guard let t=Tile(rawValue:label) else{return nil}
            return .tile(t)
        case .write,.chooseItem,.chooseApp,.choosePoint:return nil
        }
    }
    var valid:Bool {
        switch self {
        case .write,.chooseApp,.choosePoint:return true
        case .chooseItem(let value):return Area(rawValue:value) != nil
        default:return intent != nil
        }
    }
    var label:String {
        switch self {
        case .write:return "Write your text"
        case .chooseApp:return "Choose an app"
        case .chooseItem(let area):return "Choose from "+area
        case .choosePoint:return "Choose a point"
        default:return intent?.title ?? "Unavailable"
        }
    }
}

struct Route: Codable, Equatable {
    let steps:[Cue]
    var valid:Bool {(1...16).contains(steps.count) && steps.allSatisfy{$0.valid}}
    var title:String {steps.prefix(3).map{$0.label}.joined(separator:" → ") + (steps.count>3 ? " …" : "")}
}

// Online variable-order prediction. Use the longest matching suffix with
// repeated support and a strict winner. Abstain on sparse data or a tie.
// The history is local to this launch and contains only abstract cue types.
struct NextAction {
    private(set) var history=[Cue]()
    private var breakAt=Set<Int>()
    private var gap=true
    mutating func observe(_ cue:Cue?) {
        guard let cue=cue,cue.valid else { gap=true;return }
        if gap { breakAt.insert(history.count) }
        gap=false
        history.append(cue)
        if history.count>128 {
            history.removeFirst()
            breakAt=Set(breakAt.compactMap{$0>0 ? $0-1:nil})
        }
    }
    struct Prediction {
        let cue:Cue
        let depth:Int
        let support:Int
        let examples:Int
    }
    var prediction:Prediction? {
        guard history.count>=3,!gap else{return nil}
        let n=history.count
        let lastStart=breakAt.max() ?? 0
        let length=min(5,n-lastStart,n-1)
        if length==0 {return nil}
        for k in stride(from:length,through:1,by:-1){
            var scores=[Cue:Int]()
            for i in k..<n {
                if (i-k+1...i).contains(where:{breakAt.contains($0)}) {continue}
                if history[(i-k)..<i].elementsEqual(history.suffix(k)) {
                    scores[history[i],default:0]+=1
                }
            }
            let total=scores.values.reduce(0,+)
            if let best=scores.max(by:{$0.value<$1.value}), best.value>=2, best.value*3>=total*2 {
                return Prediction(cue:best.key,depth:k,support:best.value,examples:total)
            }
        }
        return nil
    }
}

// One immutable snapshot per approved step. No content, app history, AX
// identifiers, click points, drafts, scripts or remote instructions on disk.
struct Preferences: Codable, Equatable {
    var version=1
    var step=1600
    var late=0
    var debounce=280
    var mode=PlanPolicy.guided.rawValue
    var speak=false
    var large=false
    var top=false
    var motion=true
    var learning=true
    var routes=[Route]()
    var valid: Bool {
        version==1 && SwitchClock.speeds.contains(step) && [0,220,380].contains(late) &&
        [120,280,500,750].contains(debounce) && debounce < (step+650)/2 &&
        [PlanPolicy.regular,.strict,.guided].map{$0.rawValue}.contains(mode) &&
        routes.count<=12 && routes.allSatisfy{$0.valid}
    }
}

final class Profile {
    enum Issue:Error { case stale, invalid }
    private let file:URL?
    private var original:Data?
    private(set) var settings=Preferences()
    private(set) var protected=false
    init(at url:URL?){
        file=url
        guard let file=url,FileManager.default.fileExists(atPath:file.path) else{return}
        do {
            let current=try read(file)
            let saved=try JSONDecoder().decode(Preferences.self,from:current)
            let canonical=try JSONEncoder().encode(saved)
            let fields=try JSONSerialization.jsonObject(with:current)
            let encoded=try JSONSerialization.jsonObject(with:canonical)
            guard saved.valid,let map=fields as? NSDictionary,map.isEqual(encoded) else {throw Issue.invalid}
            settings=saved
            original=current
        } catch {protected=true}
    }
    private func read(_ url:URL) throws -> Data {
        let attrs=try FileManager.default.attributesOfItem(atPath:url.path)
        guard (attrs[.type] as? FileAttributeType) == .typeRegular,
              let size=attrs[.size] as? NSNumber,size.intValue<=65536 else {throw Issue.invalid}
        return try Data(contentsOf:url)
    }
    func update(_ candidate:Preferences) throws {
        guard !protected,candidate.valid else {throw Issue.invalid}
        if let file=file {
            let fm=FileManager.default
            try fm.createDirectory(at:file.deletingLastPathComponent(),withIntermediateDirectories:true,attributes:[.posixPermissions:0o700])
            let current:Data?
            do {current=fm.fileExists(atPath:file.path) ? try read(file):nil}
            catch {protected=true;throw Issue.stale}
            guard current==original else {protected=true;throw Issue.stale}
            let data=try JSONEncoder().encode(candidate)
            guard data.count<=65536 else {throw Issue.invalid}
            try data.write(to:file,options:.atomic)
            guard try read(file)==data else {protected=true;throw Issue.stale}
            original=data
        }
        settings=candidate
    }
}
