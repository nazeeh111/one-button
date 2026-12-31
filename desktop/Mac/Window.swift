import Cocoa

final class PracticeView:Plane {
    weak var desk:Practice?
    var onSelect:((Int)->Void)?
    var hero=true
    var granted=false
    private var messagePanel:MessagePanel?
    var level=0
    let advice=NSTextField(labelWithString:"")
    let titles=["Write a note","Calculate a total","Move the light","Read a story"]
    let descriptions=["Choose Write below. Add a word and choose Review text.","Try 7 + 5. Find each number under Controls.","Choose Point by grid. Pick a start, then choose Drag.","Choose Scroll, then Down to move through the story."]
    let lines=[
        "The keeper opened a door at the top of the lighthouse.",
        "There was a sea on the other side. It had no shore.",
        "A small boat hung from the ceiling by a single bright thread.",
        "The keeper climbed in. All at once the floor became the sky.",
        "A whale rose quietly out of the blue.",
        "“Are you lost?” asked the keeper.",
        "“I was looking for the light.”",
        "The keeper thought of the empty lighthouse far below.",
        "“How will the boats find their way?”",
        "The whale opened its mouth.",
        "Inside was a tiny sun.",
        "The keeper took a little of its light and held it to the glass.",
        "One by one the windows of the city opened.",
        "Across the water a moth saw the yellow square.",
        "It followed the light to the door at the top of the lighthouse.",
        "“May I have some too?” it asked.",
        "The keeper made a lamp from a drop of rain.",
        "The moth looked at its reflection.",
        "Two lights. Then three. Then ten thousand.",
        "By morning, every drop of rain carried a little of the sun.",
        "And the lighthouse was home."
    ]
    override init(frame:NSRect){
        super.init(frame:frame)
        setAccessibilityElement(true)
        setAccessibilityRole(.group)
        advice.textColor=Ink.muted
        advice.font=Ink.font(15,.regular)
        advice.maximumNumberOfLines=2
        advice.lineBreakMode = .byWordWrapping
        addSubview(advice)
    }
    required init?(coder:NSCoder){fatalError("Not loaded from a nib")}
    func configure(_ d:Practice,hero:Bool,granted:Bool,message:MessagePanel?=nil) {
        desk=d;self.hero=hero;self.granted=granted
        messagePanel=message
        advice.isHidden=hero || message != nil
        if let sheet=message {
            setAccessibilityLabel(sheet.announcement)
            needsDisplay=true
            return
        }
        if !hero {
            if d.appIndex==0,d.selected {
                let n=d.text.split(omittingEmptySubsequences:false,whereSeparator:{$0.isNewline}).count
                advice.stringValue=n>1 ? "All \(n) lines selected. Review the entire change before replacing." :
                    "The entire note is selected. Choose Rewrite selection to teach a change."
            }else{advice.stringValue=descriptions[d.appIndex]}
            advice.frame=NSRect(x:29,y:61,width:bounds.width-58,height:40)
        }
        let states=[(d.selected ? "Selected. ":"")+d.text,d.value,
                    (d.starBright ? "Lit":"Dim")+" at "+d.star.label,lines[d.lines]]
        setAccessibilityLabel(hero ? "One Button for Mac. Press Space to start the highlight. Press again to choose." :
                                    "Practice desktop. "+d.name+". "+states[d.appIndex])
        needsDisplay=true
    }
    override func draw(_ dirtyRect:NSRect) {
        if let message=messagePanel {message.draw(bounds);return}
        Ink.card(bounds,Ink.panel,radius:17,edge:Ink.line)
        if hero { welcome();return }
        guard let d=desk else{return}
        let w=bounds.width,h=bounds.height
        let title=d.appIndex==0 && d.selected ? "Selected text":titles[d.appIndex]
        Ink.text(title,NSRect(x:28,y:20,width:w-300,height:35),size:25,weight:.semibold)
        Ink.text("Practice   /   "+d.name,NSRect(x:w-280,y:25,width:250,height:25),size:15,weight:.medium,color:Ink.amber,align:.right)
        let area=NSRect(x:28,y:98,width:w-56,height:max(32,h-175))
        switch d.appIndex {
        case 0:
            Ink.card(area,NSColor(srgbRed:0.98,green:0.96,blue:0.91,alpha:1),radius:11)
            let frame=area.insetBy(dx:22,dy:min(12,area.height/8))
            let rows=d.text.split(omittingEmptySubsequences:false,whereSeparator:{$0.isNewline})
            let size=22+CGFloat(d.size)*2
            let weight:NSFont.Weight=d.bold ? .bold:.regular
            // The notebook selection covers every line. A narrow stripe at
            // the first line would imply that the rest was out of scope.
            if d.selected {Ink.card(area.insetBy(dx:9,dy:7),Ink.amber.withAlphaComponent(0.48),radius:7)}
            let spacing=frame.height/CGFloat(max(1,rows.count))
            let small=min(size,max(15,(spacing-3)/1.22))
            let font=Ink.font(small,weight)
            if rows.count>1,spacing>=22,rows.allSatisfy({(String($0) as NSString).size(withAttributes:[.font:font]).width<frame.width}){
                for (i,value) in rows.enumerated() {
                    let y=frame.minY+CGFloat(i)*spacing
                    if i>0 {Ink.line(NSPoint(x:frame.minX,y:y),NSPoint(x:frame.maxX,y:y),color:Ink.panel.withAlphaComponent(0.15))}
                    let inset=max(0,(spacing-small*1.28)/2)
                    Ink.text(String(value),NSRect(x:frame.minX,y:y+inset,width:frame.width,height:spacing-inset),
                             size:small,weight:weight,color:Ink.dark)
                }
            }else{
                Ink.text(d.text.isEmpty ? "▏":d.text,frame,size:size,weight:weight,color:Ink.dark,wrap:true)
            }
        case 1:
            let top=d.controlFrames(.controls)[0].y-d.rect.y
            Ink.text(d.value,NSRect(x:30,y:CGFloat(max(80,top-58)),width:w-60,height:54),size:42,weight:.medium,align:.center)
        case 2:
            NSGraphicsContext.saveGraphicsState()
            let clip=NSBezierPath(roundedRect:area,xRadius:10,yRadius:10)
            clip.addClip()
            NSGradient(starting:NSColor(srgbRed:0.08,green:0.11,blue:0.20,alpha:1),ending:NSColor(srgbRed:0.18,green:0.35,blue:0.44,alpha:1))?.draw(in:area,angle:90)
            for i in 1...54 {
                let x=area.minX+CGFloat(i*179%977)/977*area.width
                let y=area.minY+CGFloat(i*2017%193)/193*area.height
                Ink.circle(NSPoint(x:x,y:y),r:CGFloat(i%4)*0.33+0.5,fill:NSColor.white.withAlphaComponent(0.65))
            }
            let p=NSPoint(x:min(area.maxX-22,max(area.minX+22,CGFloat(d.star.x))),y:min(area.maxY-22,max(area.minY+22,CGFloat(d.star.y))))
            for i in stride(from:7,through:1,by:-1) {
                Ink.circle(p,r:CGFloat(i*8+16),fill:Ink.amber.withAlphaComponent(d.starBright ? 0.061:0.026))
            }
            Ink.circle(p,r:22,fill:d.starBright ? .white:Ink.amber)
            NSGraphicsContext.restoreGraphicsState()
        default:
            Ink.card(area,Ink.dark,radius:12)
            for j in 0..<min(Int(area.height/36),lines.count-d.lines){
                Ink.text(lines[d.lines+j],NSRect(x:area.minX+20,y:area.minY+11+36*CGFloat(j),width:area.width-40,height:29),size:18,weight:j==0 ? .semibold:.regular,color:j==0 ? Ink.amber:.white)
            }
        }
        for (i,b) in d.controlFrames(.controls).enumerated(){
            let frame=NSRect(x:b.x-d.rect.x,y:b.y-d.rect.y,width:b.w,height:b.h)
            Ink.card(frame,d.appIndex==1 && i%4==3 ? Ink.amber:Ink.row,radius:8)
            Ink.text(d.controlTitles(.controls)[i],frame.insetBy(dx:2,dy:max(1,(frame.height-23)/2)),size:16,weight:.medium,color:d.appIndex==1 && i%4==3 ? Ink.dark:.white,align:.center)
        }
    }
    override func mouseDown(with event:NSEvent){
        let pt=convert(event.locationInWindow,from:nil)
        guard messagePanel==nil,!hero,let d=desk else{return}
        let p=Point(d.rect.x+Int(pt.x),d.rect.y+Int(pt.y))
        if let i=d.controlFrames(.controls).firstIndex(where:{$0.contains(p)}) {
            d.button(d.controlTitles(.controls)[i])
        }
    }
    func welcome(){
        let w=bounds.width,h=bounds.height
        let ox:CGFloat=35
        let width=w*0.56
        let margin:CGFloat=max(17,(h-270)/2)
        Ink.aperture(NSRect(x:ox,y:margin,width:36,height:36))
        Ink.text("One Button",NSRect(x:ox+48,y:margin+2,width:width,height:32),size:23,weight:.semibold)
        Ink.text("Your Mac,\none switch.",NSRect(x:ox,y:margin+60,width:width-38,height:110),size:h<330 ? 39:45,weight:.semibold)
        Ink.text("Press Space to start the highlight. Press again to choose. You can wait as long as you like.",NSRect(x:ox,y:margin+176,width:width-50,height:76),size:17,color:Ink.muted,wrap:true)
        Ink.text(granted ? "Accessibility available · No switch reserved":"Practice requires no permissions",NSRect(x:ox,y:min(h-32,margin+257),width:width-20,height:25),size:14,weight:.medium,color:Ink.amber)
        let art=NSRect(x:width+10,y:23,width:w-width-34,height:h-46)
        NSGraphicsContext.saveGraphicsState()
        NSBezierPath(roundedRect:art,xRadius:16,yRadius:16).addClip()
        NSGradient(starting:NSColor(srgbRed:0.16,green:0.22,blue:0.35,alpha:1),ending:NSColor(srgbRed:0.45,green:0.31,blue:0.35,alpha:1))?.draw(in:art,angle:90)
        let moon=NSPoint(x:art.minX+art.width*0.67,y:art.minY+art.height*0.34)
        for r in (1...10).reversed(){ Ink.circle(moon,r:art.width*(0.132+CGFloat(r)/80),fill:Ink.amber.withAlphaComponent(0.032)) }
        Ink.circle(moon,r:art.width*0.132,fill:NSColor(srgbRed:1,green:0.87,blue:0.66,alpha:1))
        let tint=NSColor(srgbRed:0.07,green:0.11,blue:0.16,alpha:1)
        for j in 0..<3 {
            let b=NSBezierPath()
            let y=art.minY+art.height*(0.61+CGFloat(j)*0.125)
            b.move(to:NSPoint(x:art.minX,y:y))
            for i in 1...28 {
                let x=art.minX+CGFloat(i)*art.width/28
                let yy=y+sin(Double(i)*0.28+Double(j)*3.2)*19+CGFloat((i*147)%13)-7
                b.line(to:NSPoint(x:x,y:yy))
            }
            b.line(to:NSPoint(x:art.maxX,y:art.maxY));b.line(to:NSPoint(x:art.minX,y:art.maxY));b.close()
            tint.withAlphaComponent(0.5+CGFloat(j)*0.23).setFill();b.fill()
        }
        let base=NSRect(x:art.minX+art.width*0.26,y:art.midY,width:art.width*0.064,height:art.height*0.35)
        Ink.card(base,tint,radius:2)
        let lantern=NSPoint(x:base.midX,y:base.minY)
        let light=NSBezierPath()
        light.move(to:lantern)
        light.line(to:NSPoint(x:art.maxX,y:art.minY+art.height*0.43))
        light.line(to:NSPoint(x:art.maxX,y:art.minY+art.height*0.54))
        light.close();Ink.amber.withAlphaComponent(0.21).setFill();light.fill()
        Ink.card(NSRect(x:lantern.x-15,y:lantern.y-14,width:30,height:29),tint,radius:5)
        Ink.card(NSRect(x:lantern.x-10,y:lantern.y-9,width:20,height:17),Ink.amber,radius:3)
        for i in 1...48 {
            let p=NSPoint(x:art.minX+art.width*CGFloat((i*177)%601)/601,y:art.minY+art.height*CGFloat((i*721)%551)/1040)
            Ink.circle(p,r:i%8==0 ? 1.65:0.85,fill:.white)
        }
        NSGraphicsContext.restoreGraphicsState()
    }
}
