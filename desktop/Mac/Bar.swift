import Cocoa
import AVFoundation

final class Bar:Plane {
    weak var engine:Engine?
    private var tiles=[SwitchTile]()
    private var previousTicket = -1
    private var currentColumns=0
    private var currentRows=0
    private var displayWidth:CGFloat=0
    private var topHeight:CGFloat=0
    private var tileHeight:CGFloat=0
    private var currentLit = -1
    private var currentVoice=""
    private let speaker=AVSpeechSynthesizer()
    private var noteHeight:CGFloat=0
    private var draftHeight:CGFloat=0
    var separateMessage=false
    var compact=false
    var heightLimit:CGFloat?=nil
    private var previousHeight:CGFloat=0
    var onWake:(()->Void)?
    var onMove:(()->Void)?
    private var previousCompact=false
    private let live=NSTextField(labelWithString:"")

    init(engine:Engine){
        self.engine=engine
        super.init(frame:.zero)
        live.textColor=Ink.muted
        live.font=Ink.font(13,.medium)
        live.lineBreakMode = .byTruncatingTail
        live.alignment = .right
        addSubview(live)
        setAccessibilityElement(true)
        setAccessibilityRole(.group)
        setAccessibilityLabel("One Button switch bar")
    }
    required init?(coder:NSCoder){fatalError("Not loaded from a nib")}
    func silence() {speaker.stopSpeaking(at:.immediate); currentVoice=""}
    func height(width:CGFloat)->CGFloat {
        guard let engine=engine else{return 0}
        if compact {return 60}
        let page=engine.current
        let big=engine.settings.large
        let long=page.isReview || page.id=="list"
        let target:CGFloat=long ? (big ? 258:222) : big ? 190:165
        let maxCols=max(1,min(page.id=="grid" ? 3:5,Int((width-25)/target)))
        var cols=min(maxCols,max(page.rows.count,1))
        let count=page.rows.count
        if count>cols && count%cols==1 && (count+cols-2)/(max(1,cols-1)) == (count+cols-1)/cols {cols=max(1,cols-1)}
        currentColumns=cols
        currentRows=count==0 ? 0:(count+cols-1)/cols
        tileHeight=big ? 64:56
        let extra=page.note.count>88 || page.id=="teach"
        noteHeight=extra ? 38:20
        let available=max(142,min(380,(heightLimit ?? 510)-(64+noteHeight+CGFloat(currentRows)*(tileHeight+6))))
        draftHeight=(page.draft==nil || separateMessage) ? 0:page.largeMessage ? available:46
        topHeight=52+noteHeight+draftHeight
        if let limit=heightLimit,currentRows>0 {
            tileHeight=min(tileHeight,max(44,floor((limit-topHeight-12)/CGFloat(currentRows))-6))
        }
        return topHeight+CGFloat(currentRows)*(tileHeight+6)+12
    }
    func refresh(width:CGFloat){
        guard let e=engine else{return}
        let p=e.current
        let size=height(width:width)
        let recreate=e.ticket != previousTicket || displayWidth != width || previousCompact != compact || previousHeight != size
        if recreate {
            displayWidth=width;previousTicket=e.ticket;previousCompact=compact;previousHeight=size
            setFrameSize(NSSize(width:width,height:size))
            for b in tiles {b.removeFromSuperview()}
            tiles.removeAll()
            live.isHidden=compact
            if !compact {
                live.frame=NSRect(x:width*0.51,y:16,width:width*0.49-18,height:20)
                let w=(width-28-CGFloat(currentColumns-1)*7)/CGFloat(currentColumns)
                let version=e.ticket
                for (i,r) in p.rows.enumerated() {
                    let button=SwitchTile(r,large:e.settings.large){[weak e] in
                        guard let e=e,e.ticket==version else{return}
                        e.select(i,direct:true)
                    }
                    if p.isReview && r.id=="commit" { button.accent=true }
                    button.frame=NSRect(x:14+CGFloat(i%currentColumns)*(w+7),y:topHeight+CGFloat(i/currentColumns)*(tileHeight+6),width:w,height:tileHeight)
                    addSubview(button)
                    tiles.append(button)
                }
            }
            currentLit = -1
        }
        let lit=e.moving ? e.clock.index : -1
        if currentLit != lit || recreate {
            for (j,b) in tiles.enumerated(){b.lit=j==lit}
            currentLit=lit
        }
        var status=e.hotName+" · Start scanning"
        if e.moving && !e.shown.isEmpty {
            let upcoming=e.shown[(lit+1)%e.shown.count].title
            status="\(e.hotName) to choose   ·   \(lit+1) / \(e.shown.count)   ·   Next  "+upcoming
        }else if p.round != nil {status=e.hotName+" as the ring closes"}
        else if p.sweep != nil {status=e.hotName+" at the crossing"}
        else if e.isWorking {status="Waiting for the app"}
        else if !e.status.isEmpty {status=e.status}
        live.stringValue=status
        let current=e.lit.map{"Highlighted. "+$0.title} ?? ""
        let description=[p.title,p.note,e.lit?.preview ?? p.draft ?? "",current].filter{!$0.isEmpty}.joined(separator:". ").replacingOccurrences(of:".. ",with:". ")
        setAccessibilityLabel(compact ? e.hotName+" to resume":description)
        let spoken=(e.lit?.title ?? "")+" "+(e.lit?.detail ?? "")
        if e.settings.speak,e.moving,spoken != currentVoice,!compact {
            currentVoice=spoken
            speaker.stopSpeaking(at:.immediate)
            let voice=AVSpeechUtterance(string:spoken)
            voice.rate=0.54
            if let installed=AVSpeechSynthesisVoice.speechVoices().first(where:{$0.language.hasPrefix("en") && $0.quality == .default}) {
                voice.voice=installed
                speaker.speak(voice)
            }
        }else if !e.moving || !e.settings.speak {silence()}
        progress()
        needsDisplay=true
    }
    func progress(){
        guard let e=engine,tiles.indices.contains(currentLit) else{return}
        let visible=tiles[currentLit]
        visible.remaining=e.settings.motion ? CGFloat(max(0,1-Double(e.time()-e.clock.since)/Double(e.clock.duration))):0
        visible.needsDisplay=true
    }
    override func draw(_ rect:NSRect){
        guard let e=engine else{return}
        let p=e.current
        Ink.card(bounds.insetBy(dx:1,dy:1),Ink.dark,radius:19,edge:Ink.line,width:1.5)
        if compact {
            Ink.aperture(NSRect(x:15,y:15,width:30,height:30))
            Ink.text(e.hotName+" to resume",NSRect(x:57,y:19,width:bounds.width-68,height:24),size:16,weight:.medium)
            return
        }
        Ink.aperture(NSRect(x:16,y:13,width:25,height:25))
        Ink.text(p.title,NSRect(x:52,y:12,width:bounds.width*0.51-56,height:27),size:19,weight:.semibold)
        let info=p.note
        Ink.text(info,NSRect(x:17,y:43,width:bounds.width-34,height:noteHeight),size:14,color:p.isReview ? Ink.amber : Ink.muted,wrap:true)
        if draftHeight>0,let text=e.lit?.preview ?? p.draft {
            let area=NSRect(x:15,y:46+noteHeight,width:bounds.width-30,height:draftHeight-7)
            if p.largeMessage {
                Ink.card(area,MessagePanel.paper,radius:9)
                MessagePanel.drawText(text,in:area.insetBy(dx:18,dy:12),maximum:110)
                return
            }
            Ink.card(area,Ink.panel,radius:7)
            let value=text.isEmpty ? "Choose a letter or a word ending" :
                p.id=="writer" && text.count>40 ? "…"+String(text.suffix(40)) : text
            Ink.text(value,area.insetBy(dx:10,dy:8),size:17,weight:.medium,
                     color:text.isEmpty ? Ink.muted:.white)
        }
    }
    override func mouseDown(with event:NSEvent){
        let pt=convert(event.locationInWindow,from:nil)
        if compact || pt.y<44 {onWake?()}
    }
}

final class FloatingPanel:NSPanel {
    override var canBecomeKey:Bool {false}
    override var canBecomeMain:Bool {false}
    init(clickable:Bool){
        super.init(contentRect:NSRect(x:0,y:0,width:1,height:1),styleMask:[.borderless,.nonactivatingPanel],backing:.buffered,defer:false)
        isOpaque=false; backgroundColor = .clear
        hasShadow=clickable
        ignoresMouseEvents = !clickable
        hidesOnDeactivate=false
        level=clickable ? .floating:.statusBar
        collectionBehavior=[.canJoinAllSpaces,.fullScreenAuxiliary,.stationary,.ignoresCycle]
        isReleasedWhenClosed=false
        isMovableByWindowBackground=false
        if !clickable {setAccessibilityElement(false)}
    }
}

final class TargetLayer:Plane {
    var viewPage:ViewPage?
    var selected:Row?
    var moment=0
    var origin=Point(0,0)
    private func local(_ point:Point)->NSPoint { NSPoint(x:point.x-origin.x,y:point.y-origin.y) }
    private func box(_ b:Box)->NSRect {NSRect(x:b.x-origin.x,y:b.y-origin.y,width:b.w,height:b.h)}
    override func hitTest(_ point:NSPoint)->NSView? {nil}
    override func draw(_ rect:NSRect){
        guard let p=viewPage else{return}
        let current=selected
        for (i,point) in p.spots.enumerated() {
            let center=local(point)
            guard bounds.insetBy(dx:-20,dy:-20).contains(center) else{continue}
            if let round=p.round {
                let code=round.code
                guard code.left.contains(i),code.taps.count<code.budget else {continue}
                let remaining=code.schedule[i][code.taps.count]-(moment-round.since)
                drawRing(center,remaining:remaining,scale:code.scale)
            } else {
                drawRing(center,remaining:1000,scale:1)
            }
        }
        if let guide=p.frameGuide {
            let rect=box(guide).insetBy(dx:2,dy:2)
            if rect.width>0 && rect.height>0 {
                Ink.card(rect,.clear,radius:2,edge:Ink.dark,width:4)
                Ink.card(rect,.clear,radius:2,edge:Ink.amber,width:2)
            }
        }
        if let pass=p.sweep {
            let r=box(pass.region)
            let inPass=(0...pass.duration).contains(pass.elapsed(moment))
            let a=CGFloat(pass.line(moment)-(pass.vertical ? origin.x:origin.y))
            let start=pass.vertical ? NSPoint(x:a,y:r.minY):NSPoint(x:r.minX,y:a)
            let end=pass.vertical ? NSPoint(x:a,y:r.maxY):NSPoint(x:r.maxX,y:a)
            Ink.line(start,end,color:Ink.dark,width:6)
            Ink.line(start,end,color:inPass ? Ink.amber:.white,width:3)
        }
        if let region=p.region {
            for (j,r) in p.rows.enumerated() {
                guard let cell=r.cell else{continue}
                let area=box(cell)
                let isOn=current?.id==r.id
                let edge=isOn ? Ink.amber:NSColor.white.withAlphaComponent(0.78)
                if area.width>=5 && area.height>=5 {
                    Ink.card(area.insetBy(dx:1,dy:1),isOn ? Ink.amber.withAlphaComponent(0.17):NSColor.black.withAlphaComponent(0.025),radius:1,edge:edge,width:isOn ? 3:1)
                }
                let middle=NSPoint(x:area.minX+min(18,area.width/2),y:area.minY+min(18,area.height/2))
                if min(area.width,area.height)>=48 {
                    Ink.circle(middle,r:13,fill:isOn ? Ink.amber:Ink.dark)
                    Ink.text(String(j+1),NSRect(x:middle.x-12,y:middle.y-10,width:24,height:22),size:15,weight:.bold,color:isOn ? Ink.dark:.white,align:.center)
                }
            }
            if region.w<144 || region.h<144 { smallGuide(region,p,selected:current) }
        }
        if let c=current?.marker {
            Ink.card(box(c).insetBy(dx:-3,dy:-3),Ink.amber.withAlphaComponent(0.10),radius:6,edge:Ink.dark,width:6)
            Ink.card(box(c).insetBy(dx:-3,dy:-3),.clear,radius:6,edge:Ink.amber,width:3)
        }
        if let start=p.from {
            cross(local(start),color:.white)
            if let finish=p.aim {Ink.line(local(start),local(finish),color:Ink.amber,width:3)}
        }
        if let end=current?.cell?.mid ?? p.aim {cross(local(end),color:Ink.amber)}
    }
    private func drawRing(_ center:NSPoint,remaining:Int,scale:Int){
        func stroke(_ radius:CGFloat,_ color:NSColor,_ width:CGFloat) {
            let rect=NSRect(x:center.x-radius,y:center.y-radius,width:radius*2,height:radius*2)
            let path=NSBezierPath(ovalIn:rect)
            color.setStroke();path.lineWidth=width;path.stroke()
        }
        let progress=max(0,min(1,CGFloat(remaining)/CGFloat(1200*scale)))
        let outer:CGFloat=7+11*progress
        stroke(7,Ink.dark,5)
        stroke(7,.white,2)
        stroke(outer,Ink.dark,5)
        stroke(outer,Ink.amber,3)
        if remaining<=0 {Ink.circle(center,r:5.3,fill:Ink.amber)}
    }
    private func cross(_ p:NSPoint,color:NSColor){
        for (r,c) in [(CGFloat(2.6),Ink.dark),(CGFloat(1.25),color)] {
            for axis in [-1.0,1.0] {
                Ink.line(NSPoint(x:p.x+axis*4,y:p.y),NSPoint(x:p.x+axis*19,y:p.y),color:c,width:r)
                Ink.line(NSPoint(x:p.x,y:p.y+axis*4),NSPoint(x:p.x,y:p.y+axis*19),color:c,width:r)
            }
        }
        Ink.circle(p,r:1.6,fill:color)
    }
    private func smallGuide(_ region:Box,_ page:ViewPage,selected:Row?) {
        let r=box(region)
        // Magnify the choice geometry, never sample the user's screen.
        let x=r.midX+160<bounds.maxX ? r.midX+40:r.midX-160
        let y=max(6,min(bounds.maxY-121,r.midY-58))
        let focus=NSRect(x:x,y:y,width:114,height:114)
        Ink.card(focus,Ink.dark,radius:12,edge:Ink.line)
        let cols=min(region.w,3)
        for (j,row) in page.rows.enumerated() where row.cell != nil {
            let cell=NSRect(x:x+7+CGFloat(j%cols)*34,y:y+7+CGFloat(j/cols)*34,width:32,height:32)
            let lit=selected?.id==row.id
            Ink.card(cell,lit ? Ink.amber:Ink.row,radius:6)
            Ink.text(String(j+1),cell.insetBy(dx:2,dy:6),size:15,weight:.semibold,color:lit ? Ink.dark:.white,align:.center)
        }
    }
}
