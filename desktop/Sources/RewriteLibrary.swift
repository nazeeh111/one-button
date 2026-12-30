import Foundation

// This screen is also reachable from launch before the global switch is
// connected. No focused app, text selection or permission is necessary.
extension Engine {
    func libraryButton(_ shelf:RewriteShelf)->Row {
        Row("saved-rewrites","Saved rewrites","books.vertical",detail:"Inspect or forget"){e in
            e.listRewrites(shelf)
        }
    }
    private func listRewrites(_ shelf:RewriteShelf,offset:Int=0,replace:Bool=false,message:String=""){
        let raw=shelf.value
        guard let saved=rewriteRuntime?.catalog(raw),!shelf.protected else{
            page(ViewPage("saved-rewrites","Saved rewrites","The library could not be verified. Existing data is protected.",[backRow()]),replace:replace)
            return
        }
        let total=saved.count
        let first=offset>=total ? 0:offset,end=min(total,first+6)
        var rows=[Row]()
        for i in first..<end {
            let parts=saved[i]
            rows.append(Row("entry-\(i)","Rewrite \(i+1)","list.number",detail:"\(parts.count) parts"){e in
                e.showRewrite(shelf,raw,i,parts,first,0)
            })
        }
        if end<total {
            rows.append(Row("next","Next six","chevron.right"){e in e.listRewrites(shelf,offset:end,replace:true)})
        }
        if first>0 {
            rows.append(Row("prev","Previous six","chevron.left"){e in e.listRewrites(shelf,offset:first-6,replace:true)})
        }
        rows.append(backRow())
        let note=total==0 ? "No saved rewrites here.":"Inspect field rules without reading a document. Forget one copy at a time."
        page(ViewPage("saved-rewrites","Saved rewrites",message.isEmpty ? note:message,rows),replace:replace)
    }
    private func showRewrite(_ shelf:RewriteShelf,_ source:String,_ i:Int,_ parts:[String],_ start:Int,_ offset:Int){
        let all=parts.enumerated().map{"\($0.offset+1) · "+$0.element}.joined(separator:"   /   ")
        let end=min(all.count,offset+30)
        var rows=[Row]()
        if end<all.count {
            rows.append(Row("next","Read more","chevron.right"){e in e.showRewrite(shelf,source,i,parts,start,end)})
        }
        if offset>0 {
            rows.append(Row("prev","Previous","chevron.left"){e in e.showRewrite(shelf,source,i,parts,start,offset-30)})
        }
        rows.append(Row("forget","Forget rewrite","trash"){e in
            var check=ViewPage("forget-stored","Forget rewrite \(i+1)?","Remove this saved version permanently. Documents are unchanged.",[
                Row("cancel","Cancel","xmark"){e in e.showRewrite(shelf,source,i,parts,start,offset)},
                Row("confirm","Forget this copy","trash"){e in
                    guard e.current.id=="forget-stored",sameUnits(source,shelf.value),let core=e.rewriteRuntime,
                          let reduced=core.removing(source,i) else{
                        e.listRewrites(shelf,replace:true,message:"The library changed. Review it again.");return
                    }
                    do{
                        try shelf.update(reduced,runtime:core)
                        e.listRewrites(shelf,offset:start,replace:true,message:"Removed rewrite \(i+1).")
                    }catch{
                        e.listRewrites(shelf,replace:true,message:"Removal could not be verified.")
                    }
                }
            ])
            check.isReview=true
            e.page(check,replace:true)
        })
        rows.append(Row("back","All rewrites","arrow.left"){e in e.listRewrites(shelf,offset:start,replace:true)})
        var p=ViewPage("read-saved","Rewrite \(i+1)","\(parts.count) parts · Characters \(offset+1)–\(end) of \(all.count)",rows)
        p.draft=String(all.dropFirst(offset).prefix(30))
        page(p,replace:true)
    }
}
