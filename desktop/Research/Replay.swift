import Foundation

// Input comes only from the deterministic synthetic stream written by rings.js.
// Compare the exact proposed symbol AND the number of presses, including
// every out-of-model failure, against the independent Swift decoder.
@main struct Replay {
    static func main() throws {
        let book=TimingBook.read(URL(fileURLWithPath:"desktop/Web/rings.json"))!
        let csv=try String(contentsOfFile:"work/native/ring-vectors.csv",encoding:.utf8)
        let lines=csv.split(separator:"\n").dropFirst()
        precondition(lines.count==17920)
        var checked=0
        for (line,record) in lines.enumerated() {
            let v=record.split(separator:",")
            precondition(v.count==12)
            let n=Int(v[0])!
            let observations=v[2..<10].map{Int($0)!}
            for method in 0...1 {
                var contact=Contact(book:book,count:n,protect:method==1)!
                var flag=""
                for value in observations {
                    switch contact.press(value) {
                    case .more:continue
                    case .review(let i):flag=String(i)
                    case .none:flag="none"
                    case .interrupted:flag="interrupted"
                    }
                    break
                }
                let answer=flag+"/"+String(contact.taps.count)
                precondition(answer==String(v[method+10]),"Line \(line) mismatch")
                checked+=1
            }
        }
        print("Swift and JavaScript agree on \(checked) proposals or abstentions, including how many taps were used.")
    }
}
