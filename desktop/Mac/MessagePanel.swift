import Cocoa

// Value-only view state. Keeping the drawing alive must never retain an
// editor, a selection handle, or a callback into a previous conversation.
struct MessagePanel {
    let value:String
    let publicPage:Bool
    let caption:String
    let alternate:String?
    let reserve:Bool

    init?(_ page:ViewPage,highlighted row:Row?){
        guard let message=page.messageText else{return nil}
        publicPage=page.largeMessage
        caption=page.messageLabel
        value=message
        reserve = !page.largeMessage && page.rows.contains(where:{$0.messagePreview != nil})
        alternate = page.largeMessage ? nil : row?.messagePreview
    }
    var announcement:String {
        if publicPage {return value}
        return [caption,value,alternate.map{"If chosen. "+$0}].compactMap{$0}.joined(separator:". ")
    }
    static let paper=NSColor(srgbRed:0.965,green:0.954,blue:0.916,alpha:1.0)
    static let brown=NSColor(srgbRed:0.38,green:0.24,blue:0.11,alpha:1.0)

    // Measure the actual typeset string, including emoji and wide characters.
    // A full-size page is at most 54 code points. Longer editing previews may
    // need an ellipsis. Exact wording can always be inspected in parts.
    static func layout(_ text:String,in area:NSRect,maximum:Int,centered:Bool)->(NSAttributedString,NSRect,Int){
        let paragraph=NSMutableParagraphStyle()
        paragraph.lineBreakMode = .byWordWrapping
        paragraph.alignment=centered ? .center : .natural
        let size=NSSize(width:max(1,area.width),height:1_000_000)
        let options:NSString.DrawingOptions=[.usesLineFragmentOrigin,.usesFontLeading]
        var low=15,high=maximum,best=15
        func make(_ point:Int)->NSAttributedString{
            NSAttributedString(string:text,attributes:[.font:Ink.font(CGFloat(point),.medium),
                .foregroundColor:Ink.dark,.paragraphStyle:paragraph])
        }
        while low<=high {
            let mid=(low+high)/2
            let box=make(mid).boundingRect(with:size,options:options)
            if ceil(box.height)+4<=area.height && ceil(box.width)<=area.width {
                best=mid;low=mid+1
            }else{high=mid-1}
        }
        let rich=make(best)
        let h=min(area.height,ceil(rich.boundingRect(with:size,options:options).height)+4)
        let y=area.minY+max(0,floor((area.height-h)/2))
        return (rich,NSRect(x:area.minX,y:y,width:area.width,height:h),best)
    }

    static func drawText(_ text:String,in rect:NSRect,maximum:Int,centered:Bool=true){
        guard rect.width>0,rect.height>0 else{return}
        let (rich,area,_)=layout(text,in:rect,maximum:maximum,centered:centered)
        rich.draw(with:area,options:[.usesLineFragmentOrigin,.usesFontLeading,.truncatesLastVisibleLine])
    }
    func draw(_ rect:NSRect){
        Ink.card(rect,Self.paper,radius:17)
        let pad=min(38,max(15,rect.height*0.072))
        let content=rect.insetBy(dx:pad,dy:pad)
        if publicPage {
            Self.drawText(value,in:content,maximum:168)
            return
        }
        let heading=min(CGFloat(30),max(21,content.height/8))
        let footer:CGFloat=reserve ? min(132,content.height*0.40):0
        let header=NSRect(x:content.minX,y:content.minY,width:content.width,height:heading)
        Ink.text(caption,header,size:15,weight:.semibold,color:Self.brown)
        let body=NSRect(x:content.minX,y:header.maxY,width:content.width,height:max(20,content.height-heading-footer))
        Self.drawText(value.isEmpty ? "▏":value,in:body,maximum:74,centered:false)
        if reserve,let alternative=alternate {
            let band=NSRect(x:content.minX,y:content.maxY-footer+4,width:content.width,height:footer-4)
            Ink.card(band,Ink.amber.withAlphaComponent(0.46),radius:9)
            let label=NSRect(x:band.minX+14,y:band.minY+7,width:band.width-28,height:19)
            Ink.text("If chosen",label,size:14,weight:.semibold,color:Self.brown)
            let text=NSRect(x:label.minX,y:label.maxY,width:label.width,height:max(19,band.maxY-label.maxY-6))
            Self.drawText(alternative,in:text,maximum:35,centered:false)
        }
    }
}
