import Foundation

extension Engine {
    func wordButton(_ target:Target?=nil)->Row {
        Row("my-words","My words","text.bubble",detail:"Change words together"){e in
            if let t=target {
                guard let actual=e.fresh(t),!actual.secure else{return}
                if !e.draft.isEmpty,let old=e.draftAnchor,old != actual {e.write();return}
            }
            let note="Saved messages include the full wording. Other people may see or hear it. Opening this shelf does not save a new message."
            var p=ViewPage("open-words","Open My words?",note,[
                e.backRow("Cancel"),
                Row("open","Open My words","text.bubble"){e in
                    guard e.current.id=="open-words",let storage=e.wordStorage,let core=e.rewriteRuntime else{return}
                    if let t=target {guard e.fresh(t) != nil,!t.secure else{return}}
                    guard let shelf=storage(),shelf.personal,let f=core.words(target==nil ? "":e.draft,shelf:shelf,writer:target != nil,voice:e.speakMessage != nil) else{
                        e.status="Could not open the message shelf.";e.display?();return
                    }
                    e.activeWords=shelf
                    e.wordPage(f,target)
                }
            ],target:target)
            p.isReview=true
            e.page(p)
        }
    }

    // On exit release all references to the session's working examples.
    // Reopening the shelf must consult its current snapshot on disk.
    func closeWords(){
        if voiceReturn != nil {voiceReturn=nil;stopMessage?()}
        rewriteRuntime?.clear()
        activeWords=nil
    }
    func finishVoice(_ completed:Bool){
        guard let done=voiceReturn else{return}
        voiceReturn=nil
        if !completed {stopMessage?()}
        done(completed)
    }
    private func wordPage(_ frame:RewriteFrame,_ t:Target?){
        guard let vault=activeWords,let runtime=rewriteRuntime else{return}
        if let target=t {guard !target.secure,fresh(target) != nil else{return}}
        func backToWords(_ success:Bool) {
            guard let next=runtime.finish(success,frame.serial) else{
                closeWords();pop();return
            }
            wordPage(next,t)
        }
        if let request=frame.effect {
            switch request.kind {
            case "close":
                closeWords()
                pop()
            case "keepWords","forgetWords":
                guard let library=request.library,!vault.protected else{backToWords(false);return}
                do{
                    try vault.update(library,runtime:runtime)
                    backToWords(true)
                }catch{
                    backToWords(false)
                    status="Save unconfirmed. Check the message library."
                    display?()
                }
            case "useWords":
                guard let target=t,let next=request.after,plainRewrite(next),next.utf16.count<=512,
                      !next.contains("\n"),!next.contains("\r"),!next.contains("\t"),fresh(target) != nil else{
                    if activeWords != nil {backToWords(false)}
                    return
                }
                // This is a local, undoable draft edit. Never send it as part
                // of the same decision that selected a personal message.
                if !sameUnits(draft,next){draftHistory=Array((draftHistory+[draft]).suffix(64))}
                draft=next;draftAnchor=target;upper=false
                closeWords()
                if stack.count>=2,stack[stack.count-2].id=="writer"{stack.removeLast()}
                writer(target,replace:true)
            case "speakWords":
                guard let words=request.after,let speak=speakMessage,voiceReturn==nil else{backToWords(false);return}
                clock.stop()
                let stop=Row("stop","Stop speaking","stop.fill"){e in e.finishVoice(false)}
                var p=ViewPage("saying","Speaking","Press the switch once to stop.",[stop],target:t)
                p.messageLabel="Speaking"
                p.messageText=words
                p.draft=String(words.prefix(60))
                page(p,replace:true)
                let version=ticket
                voiceReturn={ [weak self] ok in
                    guard let self=self,self.ticket==version,self.current.id=="saying",self.activeWords != nil,
                          let result=self.rewriteRuntime?.finish(ok,frame.serial) else{return}
                    self.wordPage(result,t)
                    if !ok {self.status="Speech stopped or unavailable.";self.display?()}
                }
                speak(words){ [weak self] completed in
                    guard let self=self,self.ticket==version else{return}
                    self.finishVoice(completed)
                }
            default:
                closeWords();pop()
            }
            return
        }
        let rows=frame.items.map{entry in
            var item=Row("word-"+entry.id,entry.title,"chevron.right",detail:entry.detail){e in
                guard e.current.id=="words",e.activeWords != nil else{return}
                if let target=t {guard e.fresh(target) != nil,!target.secure else{return}}
                if let f=e.rewriteRuntime?.pick(entry.id,frame.serial){e.wordPage(f,t)}
                else{e.closeWords();e.pop();e.status="Check the current message.";e.display?()}
            }
            item.messagePreview=entry.draft
            if let sample=entry.draft {item.preview=String(sample.prefix(80))+(sample.count>80 ? "…":"")}
            return item
        }
        var p=ViewPage("words",frame.title,frame.note,rows,target:t)
        p.isReview=frame.review
        p.wording(frame)
        if frame.key=="writing" || frame.key=="groupsInput" || frame.key=="letters" {p.draft=String(frame.proposed.suffix(52))}
        else if !frame.proposed.isEmpty || frame.items.contains(where:{$0.draft != nil}) {
            let preview=frame.proposed.isEmpty ? "Choose a message or write a new one.":frame.proposed
            p.draft=String(preview.prefix(80))+(preview.count>80 ? "…":"")
        }
        page(p,replace:true)
    }
}
