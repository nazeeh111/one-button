import Foundation
import Cocoa

func testMessages()throws{
    try testMessagePanel()
    let url=URL(fileURLWithPath:"desktop/Web/rewrite.js")
    guard let core=RewriteRuntime(bundled:url) else{
        verify(false,"message runtime");return
    }
    let p=Pilot(),e=p.e,d=p.d
    let vault=RewriteShelf(at:nil,runtime:core,personal:true)
    var requests=0,spoken=[String](),stops=0
    var done:((Bool)->Void)?
    e.rewriteRuntime=core
    e.wordStorage={requests+=1;return vault}
    e.speakMessage={message,callback in spoken.append(message);done=callback}
    e.stopMessage={stops+=1}
    e.home()
    let initialText=d.text
    func keys(_ path:String){
        for key in path.split(separator:" "){p.pick("word-"+key)}
    }
    p.go("my-words","back")
    verify(requests==0 && vault.value==RewriteShelf.noMessages,"cancel before opening personal shelf")
    p.go("my-words","open")
    keys("example remember back")
    verify(vault.value==RewriteShelf.noMessages,"explicit save required")
    keys("remember read part0 next back back confirm")
    let first=vault.value
    verify(first != RewriteShelf.noMessages && !first.contains("gold"),"one example stored")
    keys("change set0 at3 spell letters1 char0 letters2 char2 letters1 char5 letters0 char3 done choose pair2")
    let gold="Paint gold beside gold. Leave blue alone."
    verify(e.current.draft==gold && vault.value==first && d.text==initialText,"per-occurrence reply changes only the draft")
    keys("fix suggested")
    verify(e.current.draft=="Paint gold beside gold. Leave gold alone.","change the scope without typing the word again")
    keys("undo redo fix choose pair2")
    verify(e.current.draft==gold && vault.value==first,"repaired wording does not teach without saving")
    keys("change set0 at5 spell letters0 char0 done more history edit0 where suggested")
    verify(e.current.draft=="Paint gold a gold. Leave gold alone.","earlier scope edits keep later changes")
    keys("undo undo")
    verify(e.current.draft==gold && d.text==initialText,"undo only in draft")
    keys("undo redo remember confirm")
    let pair=vault.value
    verify(vault.value.contains("gold") && pair != first,"contrast saved")
    keys("leave saved saved0 use change set0 at3 value0")
    verify(e.current.draft==gold && e.lit?.preview==gold,"suggest the two positions that still agree")
    keys("opposite")
    verify(e.current.draft=="Paint gold beside blue. Leave gold alone.","reverse every suggested follower")
    keys("fix suggested show")
    verify(e.current.largeMessage && e.current.draft==gold,"large text is the revised wording")
    keys("hide speak back")
    verify(spoken.isEmpty && d.calls.isEmpty,"cancel speaking")
    keys("speak confirm")
    verify(spoken==[gold] && e.current.id=="saying" && !e.moving,"one explicit voice request")
    let firstReply=done
    p.now+=1100;e.pulse();e.release()
    verify(stops==1 && e.current.id=="words" && !e.moving,"one press interrupts speech")
    keys("speak confirm")
    firstReply?(true)
    verify(e.current.id=="saying","stale speech callback ignored")
    done?(true)
    verify(e.current.id=="words" && spoken==[gold,gold],"separate approved replay")
    keys("use back use confirm")
    verify(e.current.id=="writer" && e.draft==gold && d.text==initialText && d.calls.isEmpty,"never combine wording choice with external insertion")
    p.go("insert","cancel","insert")
    p.finish()
    verify(d.text==initialText+gold && d.calls.count==1,"approved text in practice")
    p.go("my-words","open")
    keys("saved saved0 examples example1 remove back remove forget")
    verify(vault.value==first,"forget the contrasting example")
    keys("saved0 use change set0 at3 spell letters2 char1 done")
    verify(e.current.draft=="Paint n beside n. Leave n alone.","recompute proposed links after forgetting")
    keys("back back back leave saved saved0 remove forget exit")
    verify(vault.value==RewriteShelf.noMessages && e.activeWords==nil && d.calls.count==1,"forget saved copy and close")
    let directory=URL(fileURLWithPath:FileManager.default.currentDirectoryPath)
        .appendingPathComponent("work/native/words-"+UUID().uuidString)
    let path=directory.appendingPathComponent("messages.json")
    defer{try? FileManager.default.removeItem(at:directory)}
    let persisted=RewriteShelf(at:path,runtime:core,personal:true)
    verify(!FileManager.default.fileExists(atPath:path.path),"read before write")
    try persisted.update(pair,runtime:core)
    let fresh=RewriteShelf(at:path,runtime:core,personal:true)
    verify(fresh.value==pair && !fresh.protected,"reopen native personal library")
    let current=try Data(contentsOf:path)
    verify(current==Data(pair.utf8),"exact words saved")
    try fresh.update(RewriteShelf.noMessages,runtime:core)
    do{try persisted.update(pair,runtime:core);verify(false,"stale private writer")}catch{}
    let after=try Data(contentsOf:path)
    verify(after==Data(RewriteShelf.noMessages.utf8) && persisted.protected,"forget survives stale writer")
    verify(core.checkWords(RewriteShelf.blank)==nil && core.check(pair)==nil,"never mix text and structural shelf")
    let alone=Pilot()
    alone.e.rewriteRuntime=core
    alone.e.wordStorage={vault}
    alone.d.trusted=false
    alone.e.page(ViewPage("welcome","Welcome","",[alone.e.wordButton()]),root:true)
    alone.go("my-words","open","word-new","word-letters0","word-char0","word-done")
    verify(alone.e.current.draft=="a" && !alone.e.shown.contains(where:{$0.id=="word-use"}),"communication without system access")
    alone.go("word-leave","word-leave","word-exit")
    verify(alone.e.current.id=="welcome" && alone.d.selectionReads==0,"no app inspection")
    alone.go("my-words","open","word-bands","word-band0","word-band1","word-band3","word-band2","word-band0")
    alone.go("word-fixGroups","word-pos0","word-band3")
    verify(alone.e.shown.contains(where:{$0.id=="word-endWord" && $0.title=="youth"}),"an incorrect model proposal is visible")
    alone.go("word-exact","word-letterz","word-letteri","word-letterv","word-letterr","word-lettera","word-endWord")
    verify(alone.e.current.draft=="zivra" && vault.value==RewriteShelf.noMessages,"exact unfamiliar spelling without app access")
    alone.go("word-remember","word-confirm","word-leave","word-bands","word-tools","word-personal","word-allow","word-band3","word-endWord")
    verify(alone.e.current.draft=="zivra" && alone.d.selectionReads==0 && alone.d.calls.isEmpty,"opt-in transfer without any external action")
    alone.go("word-leave","word-leave","word-saved","word-saved0","word-remove","word-forget","word-exit")
    verify(vault.value==RewriteShelf.noMessages,"forget a new name through switch choices")
    // An unseen character can be added in the middle without retyping a suffix.
    e.draft="Light the sea";e.draftAnchor=d.target()
    p.go("type","my-words","open")
    keys("current change at3 spell more unicode hex0 char2 hex1 char0 hex0 char0 hex0 char5 keep done use confirm")
    verify(e.draft=="Light ★ sea","a novel Unicode character in the middle, suffix untouched")
    p.go("extras","unwrite")
    verify(e.draft=="Light the sea","undo restores entire preceding draft")
    print("Messages · \(p.presses) switch movements, linked wording, voice interruption and approval separated")
}

private func testMessagePanel()throws{
    // The greeting must disappear once somebody chooses to show a message.
    let home=ViewPage("welcome","Hello","",[])
    verify(MessagePanel(home,highlighted:nil)==nil,"no message before choosing")
    var choice=Row("suggest","suggested","pencil"){_ in}
    choice.messagePreview="a proposed name"
    var p=ViewPage("words","My words","",[choice])
    p.messageText="zivra"
    let draft=MessagePanel(p,highlighted:choice)
    verify(draft?.value=="zivra" && draft?.alternate==choice.messagePreview,"separate proposed spelling")
    verify(draft?.announcement.contains("If chosen.")==true,"accessible prediction marked")
    p.largeMessage=true
    let shown=MessagePanel(p,highlighted:choice)
    verify(shown?.announcement=="zivra" && shown?.alternate==nil && shown?.reserve==false,"only the approved display text")
    let area=NSRect(x:0,y:0,width:950,height:430)
    let (_,_,pointSize)=MessagePanel.layout("zivra",in:area,maximum:168,centered:true)
    verify(pointSize>=110,"full-size short communication")
    for w in [480,720,940] {
        for h in [145,220,400] {
            let cell=NSRect(x:17,y:12,width:w,height:h)
            for message in ["zivra",String(repeating:"W",count:54),String(repeating:"木",count:54),String(repeating:"🦋",count:54),
                            String(repeating:"e\u{301}",count:27),"وقت للحديث", "i need to stop. i will return later."] {
                let (rich,rect,_)=MessagePanel.layout(message,in:cell,maximum:168,centered:true)
                let size=NSSize(width:w,height:100_000)
                let drawn=rich.boundingRect(with:size,options:[.usesLineFragmentOrigin,.usesFontLeading])
                verify(rich.string.utf16.elementsEqual(message.utf16) && cell.contains(rect),"exact communication in its frame")
                verify(drawn.width<=rect.width+1 && drawn.height<=rect.height+1,"fit all message glyphs")
            }
        }
    }
    print("Communication display · full words in 63 measured layouts, right-to-left, wide, combining and emoji text")
}
