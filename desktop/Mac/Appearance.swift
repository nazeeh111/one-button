import Cocoa

enum Ink {
    static let amber=NSColor(srgbRed:1,green:0.74,blue:0.44,alpha:1)
    static let dark=NSColor(white:0.055,alpha:1)
    static let panel=NSColor(white:0.09,alpha:1)
    static let row=NSColor(white:0.15,alpha:1)
    static let muted=NSColor(white:0.76,alpha:1)
    static let line=NSColor(white:0.23,alpha:1)
    static let text=NSColor.white
    static func font(_ size:CGFloat,_ weight:NSFont.Weight = .regular)->NSFont {NSFont.systemFont(ofSize:size,weight:weight)}
    static func card(_ rect:NSRect, _ fill:NSColor,radius:CGFloat=10,edge:NSColor?=nil,width:CGFloat=1){
        let p=NSBezierPath(roundedRect:rect,xRadius:radius,yRadius:radius)
        fill.setFill();p.fill()
        if let edge=edge {edge.setStroke();p.lineWidth=width;p.stroke()}
    }
    static func text(_ string:String,_ rect:NSRect,size:CGFloat=15,weight:NSFont.Weight = .regular,
                     color:NSColor = .white,align:NSTextAlignment = .left,wrap:Bool=false){
        let style=NSMutableParagraphStyle()
        style.alignment=align
        style.lineBreakMode=wrap ? .byWordWrapping:.byTruncatingTail
        let attrs:[NSAttributedString.Key:Any]=[.font:font(size,weight),.foregroundColor:color,.paragraphStyle:style]
        let v=NSAttributedString(string:string,attributes:attrs)
        v.draw(with:rect,options:[.usesLineFragmentOrigin,.usesFontLeading,.truncatesLastVisibleLine])
    }
    static func line(_ p:NSPoint,_ q:NSPoint,color:NSColor,width:CGFloat=1) {
        let path=NSBezierPath()
        path.move(to:p);path.line(to:q)
        path.lineWidth=width;color.setStroke();path.stroke()
    }
    static func circle(_ center:NSPoint,r:CGFloat,fill:NSColor) {
        fill.setFill()
        NSBezierPath(ovalIn:NSRect(x:center.x-r,y:center.y-r,width:2*r,height:2*r)).fill()
    }
    static func aperture(_ rect:NSRect) {
        let mark=NSBezierPath(ovalIn:rect.insetBy(dx:1.4,dy:1.4))
        mark.lineWidth=2.7;NSColor.white.setStroke();mark.stroke()
        let arc=NSBezierPath()
        arc.appendArc(withCenter:NSPoint(x:rect.midX,y:rect.midY),radius:rect.width/2-1.4,startAngle:205,endAngle:269)
        arc.lineWidth=3.2;amber.setStroke();arc.stroke()
        let path=NSBezierPath()
        path.move(to:NSPoint(x:rect.minX+rect.width*0.41,y:rect.minY+rect.height*0.29))
        path.line(to:NSPoint(x:rect.maxX-rect.width*0.27,y:rect.midY))
        path.line(to:NSPoint(x:rect.minX+rect.width*0.41,y:rect.maxY-rect.height*0.29))
        path.close();NSColor.white.setFill();path.fill()
    }
}

class Plane:NSView {
    override var isFlipped:Bool {true}
    override var isOpaque:Bool {false}
    override init(frame:NSRect){
        super.init(frame:frame)
        appearance=NSAppearance(named:.darkAqua)
    }
    required init?(coder:NSCoder){fatalError("Not loaded from a nib")}
}

final class SwitchTile:NSButton {
    private var actionBlock:()->Void = {}
    var lit=false {didSet{if oldValue != lit {needsDisplay=true;setAccessibilityValue(lit ? "Highlighted":"")}}}
    var remaining:CGFloat=1
    var large=false
    var label="",hint="",symbol=""
    var accent=false
    override var isFlipped:Bool {true}
    init(_ row:Row,large:Bool=false,action:@escaping ()->Void) {
        super.init(frame:.zero)
        isBordered=false
        title=""
        focusRingType = .exterior
        self.actionBlock=action
        self.large=large
        label=row.title;hint=row.detail;symbol=row.symbol
        self.target=self;self.action=#selector(pressed)
        let name=row.title+(row.detail.isEmpty ? "":" · "+row.detail)
        setAccessibilityLabel(name)
        toolTip=name
    }
    @objc private func pressed(){actionBlock()}
    required init?(coder:NSCoder){fatalError("Not loaded from a nib")}
    override func draw(_ rect:NSRect){
        let active=lit || isHighlighted
        let fill=active ? NSColor.white:accent ? Ink.amber:Ink.row
        let ink=active || accent ? Ink.dark:NSColor.white
        Ink.card(bounds.insetBy(dx:1,dy:1),fill,radius:11,edge:lit ? Ink.amber : nil,width:2)
        let icon=NSImage(systemSymbolName:symbol,accessibilityDescription:nil)
        let s:CGFloat=large ? 20:17
        let space=hint.isEmpty ? 0.0 : 16.0
        let offset:CGFloat=icon==nil || bounds.width<115 ? 12:37
        if let image=icon,offset>12 {
            let paint=NSImage.SymbolConfiguration(paletteColors:[ink])
            let size=NSImage.SymbolConfiguration(pointSize:s-2,weight:.medium)
            let v=image.withSymbolConfiguration(size.applying(paint)) ?? image
            v.isTemplate=false
            let factor=min(19/v.size.width,19/v.size.height)
            let w=v.size.width*factor,h=v.size.height*factor
            v.draw(in:NSRect(x:21-w/2,y:bounds.midY-h/2,width:w,height:h),from:.zero,operation:.sourceOver,fraction:1,respectFlipped:true,hints:nil)
        }
        let h=s+5
        let y=(bounds.height-h-CGFloat(space))/2
        Ink.text(label,NSRect(x:offset,y:y,width:bounds.width-offset-8,height:h),size:s-1,weight:.medium,color:ink)
        if !hint.isEmpty { Ink.text(hint,NSRect(x:offset,y:y+h-1,width:bounds.width-offset-9,height:17),size:12,weight:.medium,color:active || accent ? Ink.dark:Ink.muted) }
        if lit && remaining>0 {
            Ink.card(NSRect(x:9,y:bounds.height-6,width:(bounds.width-18)*remaining,height:4),NSColor(srgbRed:0.66,green:0.29,blue:0.05,alpha:1),radius:2)
        }
    }
}
