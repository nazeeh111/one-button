import Foundation

// Screen geometry in the top-left, global coordinates used by macOS AX
// and Core Graphics. Coordinates are logical points, not backing pixels.
struct Point: Equatable, Hashable, Codable {
    var x: Int
    var y: Int
    init(_ x: Int, _ y: Int) { self.x = x; self.y = y }
    var label: String { "\(x), \(y)" }
}
struct Box: Equatable, Hashable, Codable {
    var x: Int, y: Int, w: Int, h: Int
    init(_ x: Int, _ y: Int, _ width: Int, _ height: Int) {
        self.x=x; self.y=y; self.w=width; self.h=height
    }
    var mid: Point { Point(x + w/2, y + h/2) }
    var valid: Bool { w > 0 && h > 0 && w < 100000 && h < 100000 && abs(Double(x)) < 1000000 && abs(Double(y)) < 1000000 }
    func contains(_ p: Point) -> Bool { valid && p.x >= x && p.y >= y && p.x < x+w && p.y < y+h }
    func hit(_ b: Box) -> Bool { valid && b.valid && max(x,b.x) < min(x+w,b.x+b.w) && max(y,b.y) < min(y+h,b.y+b.h) }
    // Divide each dimension into at most three nonempty intervals.
    // The floor boundaries give exact coverage even for narrow displays.
    var parts: [Box] {
        guard valid, w > 1 || h > 1 else { return [] }
        let cols=min(w,3), rows=min(h,3)
        return (0..<(cols*rows)).map { j in
            let r=j/cols, c=j%cols
            return Box(x+c*w/cols,y+r*h/rows,(c+1)*w/cols-c*w/cols,(r+1)*h/rows-r*h/rows)
        }
    }
}

struct Display: Equatable {
    let id: UInt32
    let title: String
    let bounds: Box
}

// These tokens are local to the host and the current invocation. Never
// export the contents of a focused application to a ranker or to disk.
struct Target: Equatable {
    let app: String
    let name: String
    let pid: Int32
    let window: String
    let focus: String
    let secure: Bool
    let frame: Box?
    let displays: [Display]
    var headline: String { name.isEmpty ? "No active application" : name }
}
struct Application: Equatable {
    let id: String
    let title: String
    let running: Bool
    let token: Int
}

enum Area: String, CaseIterable {
    case controls = "Controls"
    case menus = "Menu bar"
    case windows = "Windows"
    case focused = "Focused item"
}

struct Control: Equatable {
    let token: Int
    let label: String
    let role: String
    let verb: String
    let frame: Box?
    let group: String
    // A non-content identifier for optional, in-memory replay. Nil is
    // expected on generic views. It must be unique in a fresh snapshot.
    let key: String?
    var title: String { verb + " " + label }
}

enum MouseButton: String, CaseIterable {
    case primary="Click", double="Double click", secondary="Right click", move="Move only", drag="Drag", command="Command click", shift="Shift click"
}
enum Direction: String, CaseIterable {
    case down="Down", up="Up", right="Right", left="Left"
}
enum Tile: String, CaseIterable {
    case left="Left half", right="Right half", full="Fill desktop", center="Center", smaller="Smaller", next="Next display", restore="Restore"
}

struct Mods: OptionSet, Equatable, Hashable {
    let rawValue: Int
    static let command=Mods(rawValue:1), option=Mods(rawValue:2), control=Mods(rawValue:4), shift=Mods(rawValue:8)
    static let available: [(String,Mods)]=[("Command",.command),("Shift",.shift),("Option",.option),("Control",.control)]
    var title: String {
        let pieces=[(Mods.control,"⌃"),(.option,"⌥"),(.shift,"⇧"),(.command,"⌘")]
        return pieces.filter{contains($0.0)}.map{$0.1}.joined()
    }
}
struct Stroke: Equatable, Hashable {
    let key: String
    var mods: Mods = []
    init(_ key: String, _ mods: Mods = []) { self.key=key; self.mods=mods }
    var label: String { mods.title + key }
}

enum Intent: Equatable {
    case use(Control,Area)
    case open(Application)
    case key(Stroke)
    case text(String)
    case mouse(MouseButton,Point,Point?)
    case scroll(Direction,Int)
    case tile(Tile)
    var title: String {
        switch self {
        case let .use(c,_): return c.title
        case let .open(a): return (a.running ? "Switch to " : "Open ") + a.title
        case let .key(k): return "Press " + k.label
        case let .text(t): return "Insert \(t.count) character" + (t.count==1 ? "" : "s")
        case let .mouse(m,p,q): return m.rawValue + " at " + p.label + (q.map { " → " + $0.label } ?? "")
        case let .scroll(dir,steps): return "Scroll " + dir.rawValue.lowercased() + " · \(steps) lines"
        case let .tile(t): return "Window · " + t.rawValue
        }
    }
    var note: String {
        switch self {
        case let .use(c,_): return c.role + (c.group.isEmpty ? "" : " · " + c.group)
        case let .open(a): return a.id
        case let .key(k): return k.explanation
        case let .text(s): return s
        case .mouse: return "Check the mark on screen. The app decides what it does."
        case .scroll: return "At the pointer in the current app."
        case .tile: return "Reposition the focused window."
        }
    }
}

struct Observation {
    let items: [Control]
    let note: String
    let partial:Bool
    init(_ items: [Control], _ note: String="", partial:Bool=false) {
        self.items=items;self.note=note;self.partial=partial
    }
}
struct Receipt: Equatable {
    enum Kind: String { case confirmed, submitted, refused, uncertain }
    let kind: Kind
    let message: String
    static func observed(_ s:String) -> Self { .init(kind:.confirmed,message:s) }
    static func sent(_ s:String) -> Self { .init(kind:.submitted,message:s) }
    static func no(_ s:String) -> Self { .init(kind:.refused,message:s) }
    static func unknown(_ s:String) -> Self { .init(kind:.uncertain,message:s) }
    var accepted: Bool { kind == .confirmed || kind == .submitted }
}
protocol DesktopPort: AnyObject {
    var practice: Bool { get }
    var trusted: Bool { get }
    var foregroundID: Int32 { get }
    func target() -> Target?
    func catalog() -> [Application]
    func read(_ area: Area, for target: Target, then: @escaping (Observation) -> Void)
    func stillHere(_ item:Control,in area:Area,at target:Target)->Bool
    func act(_ intent: Intent, at target: Target, then: @escaping (Receipt) -> Void)
}

// The scan has no timeout action. A wake pulse, switch bounce, or a stalled
// run loop can never advance past more than one displayed opportunity.
struct SwitchClock {
    var step = 1600
    var extra = 650
    var guardMS = 280
    var cycles = 3
    var boundary = 0
    static let speeds=[800,1100,1600,2200,3000,4500,6500,9000,12000]
    private(set) var active=false
    private(set) var index=0, turn=0, count=0, since=0
    private var down=false, previous:Int?, last = -100000
    var duration: Int { step + (index==0 ? extra : 0) }
    var due: Int { since+duration }
    mutating func start(_ size:Int, now:Int) {
        count=size; turn=0; index=0; previous=nil; since=now; active=size>0
    }
    mutating func stop() { active=false; previous=nil }
    mutating func release() { down=false }
    mutating func pauseAndRelease() { stop(); release() }
    mutating func tick(_ now:Int) -> Bool {
        guard active && now>=due else {return false}
        previous=index
        index=(index+1)%count
        if index==0 {
            turn+=1
            if cycles>0 && turn>=cycles { stop() }
        }
        since=now
        return true
    }
    enum Pulse: Equatable { case ignored, wake, pick(Int), check(Int,Int) }
    mutating func accept(now:Int)->Bool {
        guard !down else{return false}
        down=true
        guard now-last>=guardMS else{return false}
        last=now
        return true
    }
    mutating func press(_ size:Int, now:Int, checking:Bool=false)->Pulse {
        guard accept(now:now) else{return .ignored}
        guard active && count==size && size>0 else { start(size,now:now); return .wake }
        if !checking, let p=previous,p != index, now-since<boundary { return .check(p,index) }
        return .pick(index)
    }
}

func cleanLabel(_ s:String, cap:Int=110)->String {
    let kept=s.unicodeScalars.filter { !CharacterSet.controlCharacters.contains($0) && !CharacterSet.illegalCharacters.contains($0) && ![0x202a,0x202b,0x202c,0x202d,0x202e,0x2066,0x2067,0x2068,0x2069].contains($0.value) }
    return String(String(String.UnicodeScalarView(kept)).split(whereSeparator:{$0.isWhitespace}).joined(separator:" ").prefix(cap))
}
