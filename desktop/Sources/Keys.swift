import Foundation

// Apple virtual key positions. Text entry is a separate Unicode action and
// does not depend on these US key labels. No text is obtained from the OS.
extension Stroke {
    static let codes: [String:UInt16] = [
        "A":0,"S":1,"D":2,"F":3,"H":4,"G":5,"Z":6,"X":7,"C":8,"V":9,"B":11,"Q":12,"W":13,
        "E":14,"R":15,"Y":16,"T":17,"1":18,"2":19,"3":20,"4":21,"6":22,"5":23,"=":24,"9":25,
        "7":26,"-":27,"8":28,"0":29,"]":30,"O":31,"U":32,"[":33,"I":34,"P":35,"Return":36,
        "L":37,"J":38,"'":39,"K":40,";":41,"\\":42,",":43,"/":44,"N":45,"M":46,".":47,
        "Tab":48,"Space":49,"`":50,"Delete":51,"Escape":53,
        "F1":122,"F2":120,"F3":99,"F4":118,"F5":96,"F6":97,"F7":98,"F8":100,"F9":101,
        "F10":109,"F11":103,"F12":111,"F13":105,"F14":107,"F15":113,"F16":106,"F17":64,
        "F18":79,"F19":80,"F20":90,"Home":115,"End":119,"Page up":116,"Page down":121,
        "Forward delete":117,"Left":123,"Right":124,"Down":125,"Up":126
    ]
    static let locations=["Up","Down","Left","Right","Tab","Space","Return","Escape","Delete","Forward delete","Home","End","Page up","Page down"]
    var explanation:String {
        if self == Stroke("Return") { return "May submit the current form or message." }
        if self == Stroke("V",.command) { return "The destination app reads the current clipboard." }
        if self == Stroke("Delete") || key=="Forward delete" { return "May remove the current selection." }
        return "The front app interprets this shortcut. Check its focus."
    }
    static let sets:[(String,[(String,Stroke)])]=[
        ("Move",["Tab","Return","Space","Escape","Up","Down","Left","Right","Page up","Page down","Home","End","Delete","Forward delete"].map{($0,Stroke($0))}+[("Previous field",Stroke("Tab",.shift))]),
        ("Edit",[("Undo",Stroke("Z",.command)),("Redo",Stroke("Z",[.command,.shift])),("Select all",Stroke("A",.command)),("Copy",Stroke("C",.command)),("Paste",Stroke("V",.command)),("Cut",Stroke("X",.command)),("Find",Stroke("F",.command)),("Find next",Stroke("G",.command)),("Save",Stroke("S",.command)),("New",Stroke("N",.command)),("Open",Stroke("O",.command)),("Bold",Stroke("B",.command)),("Italic",Stroke("I",.command))]),
        ("Browse",[("Address bar",Stroke("L",.command)),("Back",Stroke("[",.command)),("Forward",Stroke("]",.command)),("New tab",Stroke("T",.command)),("Next tab",Stroke("Tab",.control)),("Previous tab",Stroke("Tab",[.shift,.control])),("Reopen tab",Stroke("T",[.shift,.command])),("Reload",Stroke("R",.command)),("Larger",Stroke("=",.command)),("Smaller",Stroke("-",.command)),("Actual size",Stroke("0",.command)),("Close tab or window",Stroke("W",.command))]),
        ("Select",["Left","Right","Up","Down"].flatMap { d in [("Extend "+d,Stroke(d,.shift)),("By word "+d,Stroke(d,[.shift,.option])),("To edge "+d,Stroke(d,[.shift,.command]))] })
    ]
}
struct CompletionModel: Decodable {
    let words:[String:[String:Int]]
    let counts:[String:[String:Int]]
    static func read(_ url:URL?)->Self? {
        struct Models:Decodable { let completion:CompletionModel }
        guard let url=url,let data=try? Data(contentsOf:url) else {return nil}
        return (try? JSONDecoder().decode(Models.self,from:data))?.completion
    }
    private func letter(_ c:Character)->Bool { c=="'" || c.isASCII && c.isLetter }
    func offers(_ text:String,limit:Int=3)->[(label:String,append:String)] {
        let low=text.lowercased()
        let prefix=String(low.reversed().prefix(while:letter).reversed())
        let context=low.dropLast(prefix.count).split(whereSeparator:{ !letter($0) }).map(String.init)
        var scores=[String:Int]()
        for n in 0...min(2,context.count) {
            let key=context.suffix(n).joined(separator:" ")
            for (w,weight) in words[key] ?? [:] where w.hasPrefix(prefix) && w.count>prefix.count {
                scores[w,default:0]+=weight*[1,6,36][n]
            }
        }
        return scores.keys.sorted { a,b in
            if scores[a] != scores[b] {return scores[a]!>scores[b]!}
            if a.count != b.count {return a.count<b.count}
            return a<b
        }.prefix(limit).map { word in
            var ending=String(word.dropFirst(prefix.count))
            let previous=text.drop(while:{$0==" "})
            let final=previous.trimmingCharacters(in:.whitespaces).last
            if text.isEmpty || (text.last==" " && ".!?".contains(final ?? " ")) || prefix.isEmpty && ending=="i" {
                ending=String(ending.prefix(1)).uppercased()+ending.dropFirst()
            }
            return (String(text.suffix(prefix.count))+ending,ending+" ")
        }
    }
    func letters(_ text:String,alphabet:[String])->[String] {
        let t=text.lowercased()
        let scores=alphabet.map{ c -> Int in
            var value=0
            for i in 0...min(4,t.count){value+=(counts[String(t.suffix(i))]?[c] ?? 0)*[1,9,81,729,6561][i]}
            return value
        }
        return alphabet.indices.sorted{scores[$0] == scores[$1] ? $0<$1 : scores[$0]>scores[$1]}.map{alphabet[$0]}
    }
}
