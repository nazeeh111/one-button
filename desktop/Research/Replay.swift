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

        let repairs=try String(contentsOfFile:"work/native/repair-vectors.csv",encoding:.utf8)
        let retry=repairs.split(separator:"\n").dropFirst()
        precondition(!retry.isEmpty)
        for (i,line) in retry.enumerated() {
            let row=line.split(separator:",")
            precondition(row.count==5)
            var attempt=Contact(book:book,count:Int(row[0])!,protect:false)!
            var answer=Contact.Result.none
            for tap in row[2].split(separator:" "){answer=attempt.press(Int(tap)!)}
            var omit:Int?=nil
            if case .review(let j)=answer {omit=j;precondition(j != Int(row[1])!)}
            answer=attempt.reconsider(excluding:omit)
            if row[3] != "-" {
                for tap in row[3].split(separator:" ") {
                    precondition(!attempt.done)
                    answer=attempt.press(Int(tap)!)
                }
            }
            let name:String
            switch answer {
            case .review(let j):name=String(j)
            case .none:name="none"
            default:preconditionFailure("Unexpected retry state")
            }
            precondition(name==row[4],"Retry mismatch at "+String(i))
        }
        print("Verified \(retry.count) corrections and post-interruption outcomes.")
    }
}
