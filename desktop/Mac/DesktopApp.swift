import Cocoa
import ApplicationServices

final class SetupWindow:NSWindow {
    var pressed:((Bool)->Void)?
    var exitSetup:(()->Void)?
    override func sendEvent(_ event:NSEvent){
        if event.type == .keyDown || event.type == .keyUp {
            if event.keyCode==53 {
                if event.type == .keyDown && !event.isARepeat {exitSetup?()}
                return
            }
            if [49,36,18,105,79,80].contains(event.keyCode) && !event.modifierFlags.contains(.command) {
                if !event.isARepeat {pressed?(event.type == .keyDown)}
                return
            }
        }
        super.sendEvent(event)
    }
}

// The only two environments are the in-process practice desk and an
// explicitly armed, permission-gated host. Entering setup unregisters it.
@MainActor final class DesktopApp:NSObject,NSApplicationDelegate,NSWindowDelegate {
    var setupWindow:SetupWindow!
    let practiceView=PracticeView(frame:.zero)
    let overlay=FloatingPanel(clickable:true)
    var overlays=[FloatingPanel]()
    let input=SwitchInput()
    var system:SystemPort?
    var sandbox=Practice()
    var practiceProfile=Profile(at:nil)
    var practiceSession:Engine.Session?
    var macSession:Engine.Session?
    var bar:Bar!
    var engine:Engine!
    var timer:Timer?
    var observers=[NSObjectProtocol]()
    var controller:NSStatusItem!
    var armed=false
    var parked=false
    var hero=true
    var lastExternal:NSRunningApplication?
    var lastCheck=0
    var layingOut=false
    var seenPermission=false
    var welcomeStatus=""
    var model:CompletionModel?
    var timing:TimingBook?
    var rewriteRuntime:RewriteRuntime?
    var practiceShelf:RewriteShelf?
    var practiceMessages:RewriteShelf?
    var wordsFile:URL?
    let messageVoice=MessageVoice()
    var savedShelf:RewriteShelf?
    var normal:Profile!
    let safeOnly=CommandLine.arguments.contains("--practice-only") ||
        Bundle.main.bundleIdentifier=="io.github.nazeeh111.onebutton.practice"
    var QA:Bool {safeOnly && CommandLine.arguments.contains("--render-fixture")}
    let overlayLocal=TargetLayer(frame:.zero)

    func applicationDidFinishLaunching(_ n:Notification){
        let support=FileManager.default.urls(for:.applicationSupportDirectory,in:.userDomainMask).first
        normal=Profile(at:safeOnly ? nil:support?.appendingPathComponent("One Button Switch",isDirectory:true).appendingPathComponent("preferences.json"))
        model=CompletionModel.read(Bundle.main.url(forResource:"models",withExtension:"json"))
        timing=TimingBook.read(Bundle.main.url(forResource:"rings",withExtension:"json"))
        if let reader=RewriteRuntime(bundled:Bundle.main.url(forResource:"rewrite",withExtension:"js")){
            rewriteRuntime=reader
            practiceShelf=RewriteShelf(at:nil,runtime:reader)
            practiceMessages=RewriteShelf(at:nil,runtime:reader,personal:true)
            let folder=support?.appendingPathComponent("One Button Switch",isDirectory:true)
            if !safeOnly {wordsFile=folder?.appendingPathComponent("messages.json")}
            savedShelf=RewriteShelf(at:safeOnly ? nil:folder?.appendingPathComponent("rewrites.json"),runtime:reader)
        }
        if !QA {statusItem()}
        let rect=NSRect(x:0,y:0,width:1060,height:750)
        let win=SetupWindow(contentRect:rect,styleMask:[.titled,.closable,.miniaturizable,.resizable],backing:.buffered,defer:false)
        win.title="One Button"
        win.titlebarAppearsTransparent=true
        win.isReleasedWhenClosed=false
        win.appearance=NSAppearance(named:.darkAqua)
        win.backgroundColor=NSColor(white:0.035,alpha:1)
        win.minSize=NSSize(width:790,height:650)
        win.isMovableByWindowBackground=false
        win.center()
        setupWindow=win
        setupWindow.contentView?.addSubview(practiceView)
        win.delegate=self
        win.pressed={ [weak self] down in self?.switchEvent(down) }
        win.exitSetup={ [weak self] in
            guard let self=self else{return}
            if self.hero && self.engine.current.id=="welcome"{self.engine.quitPage()}else{self.welcome()}
        }
        input.changed={ [weak self] down in self?.switchEvent(down) }
        let center=NSWorkspace.shared.notificationCenter
        observers.append(center.addObserver(forName:NSWorkspace.didActivateApplicationNotification,object:nil,queue:.main){ [weak self] note in
            MainActor.assumeIsolated {
                guard let self=self,let app=note.userInfo?[NSWorkspace.applicationUserInfoKey] as? NSRunningApplication,
                      app.processIdentifier != getpid(),app.activationPolicy == .regular else{return}
                self.lastExternal=app
                if self.armed,!self.engine.isWorking,self.engine.context?.pid != app.processIdentifier {
                    self.engine.invalidate("App changed. Press to resume.")
                }
            }
        })
        for event in [NSWorkspace.willSleepNotification,NSWorkspace.sessionDidResignActiveNotification] {
            observers.append(center.addObserver(forName:event,object:nil,queue:.main){ [weak self] _ in
                MainActor.assumeIsolated {
                    guard let self=self else{return}
                    if self.armed {self.welcome("Switch released. Reconnect when ready.",front:false)}
                }
            })
        }
        observers.append(NotificationCenter.default.addObserver(forName:NSApplication.didChangeScreenParametersNotification,object:nil,queue:.main){[weak self] _ in
            MainActor.assumeIsolated {
                guard let self=self,self.armed else{return}
                self.hideMarks()
                self.engine.invalidate("Displays changed. Choose the target again.")
            }
        })
        let t=Timer(timeInterval:1/30,repeats:true){ [weak self] _ in MainActor.assumeIsolated { self?.tick() } }
        RunLoop.main.add(t,forMode:.common)
        timer=t
        if let previous=NSWorkspace.shared.frontmostApplication,previous.processIdentifier != getpid(){lastExternal=previous}
        welcome(front:!QA)
        if QA {renderFixture()}
    }
    func applicationShouldTerminateAfterLastWindowClosed(_ sender:NSApplication)->Bool {false}
    func applicationShouldHandleReopen(_ sender:NSApplication,hasVisibleWindows flag:Bool)->Bool {
        if !armed && setupWindow != nil {setupWindow.makeKeyAndOrderFront(nil)}
        return true
    }
    func applicationWillTerminate(_ n:Notification){ input.detach();bar?.silence();messageVoice.stop();timer?.invalidate() }
    func windowShouldClose(_ sender:NSWindow)->Bool {
        if engine?.voiceReturn != nil {engine.finishVoice(false)}
        if armed {welcome()}else {engine.quitPage()}
        return false
    }
    func windowDidResignKey(_ n:Notification){
        if !armed && engine != nil {
            engine.clock.pauseAndRelease()
            engine.rest()
        }
    }
    func windowDidResize(_ n:Notification){if !armed && engine != nil {present()}}
    func windowDidMove(_ n:Notification){if !armed && engine != nil {present()}}
    private func statusItem(){
        controller=NSStatusBar.system.statusItem(withLength:NSStatusItem.squareLength)
        controller.button?.image=NSImage(systemSymbolName:"circle.circle.fill",accessibilityDescription:"One Button")
        controller.button?.toolTip="One Button"
        let menu=NSMenu()
        for (label,selector) in [("Open setup and release switch",#selector(reset)),("Pause scanning",#selector(stop)),("Quit One Button",#selector(quit))] {
            let item=NSMenuItem(title:label,action:selector,keyEquivalent:"");item.target=self;menu.addItem(item)
        }
        controller.menu=menu
    }
    @objc private func reset(){welcome("Switch released.")}
    @objc private func stop(){engine.rest();bar.silence()}
    @objc private func quit(){input.detach();NSApp.terminate(nil)}
    func switchEvent(_ down:Bool){
        guard let engine=engine else{return}
        if down && parked {
            parked=false
            engine.clock.stop()
            engine.pulse()
            return
        }
        if down {engine.pulse()}else{engine.release()}
    }
    func attach(_ port:DesktopPort,profile:Profile){
        messageVoice.stop()
        bar?.silence();bar?.removeFromSuperview()
        engine?.display=nil
        engine?.frameDisplay=nil
        engine?.action=nil
        let e=Engine(port:port,profile:profile,model:model)
        e.timingBook=timing
        rewriteRuntime?.clear()
        e.rewriteRuntime=rewriteRuntime
        e.rewriteShelf=port.practice ? practiceShelf:savedShelf
        if let core=rewriteRuntime {
            let temporary=safeOnly || (port.practice && !hero)
            e.wordStorage={ [weak self] in
                guard let self=self else{return nil}
                if temporary {return self.practiceMessages}
                return RewriteShelf(at:self.wordsFile,runtime:core,personal:true)
            }
        }
        if messageVoice.available {
            e.speakMessage={ [weak self] text,done in
                guard let self=self else{done(false);return}
                self.bar?.silence()
                self.messageVoice.say(text,done)
            }
            e.stopMessage={ [weak self] in self?.messageVoice.stop() }
        }
        engine=e
        e.display={ [weak self] in self?.present() }
        e.frameDisplay={ [weak self,weak e] in
            guard let self=self,let e=e else{return}
            if self.armed {
                for panel in self.overlays where panel.isVisible {
                    if let layer=panel.contentView as? TargetLayer {
                        layer.moment=e.lastFrame;layer.needsDisplay=true
                    }
                }
            } else {
                self.overlayLocal.moment=e.lastFrame;self.overlayLocal.needsDisplay=true
            }
        }
        e.action={ [weak self] op in self?.handle(op) }
        bar=Bar(engine:e)
        bar.onWake={ [weak self] in self?.switchEvent(true);self?.switchEvent(false) }
        if armed {overlay.contentView=bar}
        else {
            setupWindow.contentView?.addSubview(bar)
            overlayLocal.removeFromSuperview()
            setupWindow.contentView?.addSubview(overlayLocal)
        }
    }
    func welcome(_ note:String="",front:Bool=true){
        if let current=engine {
            if armed {macSession=current.session}
            else if !hero {practiceSession=current.session}
        }
        input.detach()
        armed=false;parked=false;hero=true;system=nil
        overlay.orderOut(nil)
        hideMarks()
        seenPermission = !safeOnly && AXIsProcessTrusted()
        sandbox.onUpdate={ [weak self] in
            guard let self=self,!self.armed else{return}
            self.practiceView.configure(self.sandbox,hero:self.hero,granted:self.seenPermission)
        }
        attach(sandbox,profile:Profile(at:nil))
        engine.clock.step=(!safeOnly ? normal:practiceProfile).settings.step
        let start=Row("practice","Try the desktop","rectangle.inset.filled",detail:"No permissions"){e in e.action?(.practice)}
        var rows=[start]
        if !safeOnly {
            rows.append(Row("access","Control my Mac","macwindow",detail:seenPermission ? "Connect a switch":"Set up access"){e in e.action?(.begin(""))})
        }
        if engine.wordStorage != nil {rows.append(engine.wordButton())}
        rows.append(Row("pace","Pace","timer",detail:String(format:"%.1f s",Double(engine.clock.step)/1000)){[weak self] _ in self?.pace()})
        if !safeOnly {
            rows.append(Row("film","Film studio","film",detail:"Bundled offline"){e in e.action?(.studio)})
            rows.append(Row("workshop","Workshop","lightbulb",detail:"Invent a technique"){e in e.action?(.workshop)})
            rows.append(Row("rewrite","Rewrite text","text.badge.checkmark",detail:"Local text pad"){e in e.action?(.rewrite)})
            if let shelf=savedShelf {rows.append(engine.libraryButton(shelf))}
            rows.append(Row("screening","Direct a film","play.rectangle",detail:"The Eleventh Shot"){e in e.action?(.demo)})
        }
        rows.append(Row("quit","Quit","power"){e in e.quitPage()})
        let instruction=safeOnly ? "Practice only. No system access or global switch." : "Use Space, Return, 1 or F13 here. Your Mac stays untouched until you connect."
        engine.page(ViewPage("welcome","Start here",note.isEmpty ? instruction:note,rows),root:true)
        present()
        if front {setupWindow.makeKeyAndOrderFront(nil); NSApp.activate(ignoringOtherApps:true)}
    }
    func pace(){
        var rows=[Row]()
        for n in SwitchClock.speeds {
            rows.append(Row("speed-\(n)",String(format:"%.1f seconds",Double(n)/1000),"timer"){[weak self] e in
                guard let self=self else{return}
                if !self.safeOnly {
                    var prefs=self.normal.settings
                    prefs.step=n;prefs.debounce=min(500,prefs.debounce)
                    do {try self.normal.update(prefs)}catch {self.welcome("Previous settings preserved. Could not save pace.");return}
                }
                var prefs=self.practiceProfile.settings;prefs.step=n;prefs.debounce=min(500,prefs.debounce)
                try? self.practiceProfile.update(prefs)
                e.pop();e.clock.step=n
                if !self.safeOnly{self.welcome("Pace saved. Press to start.")}
                else {self.present()}
            })
        }
        engine.page(ViewPage("pace","Time per choice","The first choice also gets 0.65 extra seconds.",rows+[engine.backRow()]))
    }
    func connect(){
        guard !safeOnly else{return}
        seenPermission=AXIsProcessTrusted()
        if !seenPermission {
            engine.page(ViewPage("access","System access","macOS requires Accessibility. Grant it yourself in Privacy & Security. You can keep practicing without it.",[
                Row("show","Show permission request","hand.raised"){[weak self] e in
                    e.rest("Return after reviewing the macOS request.")
                    guard self?.safeOnly==false else{return}
                    let key=kAXTrustedCheckOptionPrompt.takeUnretainedValue() as String
                    _=AXIsProcessTrustedWithOptions([key:true] as CFDictionary)
                },
                Row("again","Check access","arrow.clockwise"){[weak self] _ in self?.welcome("Access checked. Choose Control my Mac to continue.")},
                Row("practice","Practice","rectangle.inset.filled"){e in e.action?(.practice)},
                Row("setup","Start over","arrow.left"){e in e.action?(.setup)}
            ]))
            return
        }
        var rows=SwitchInput.names.map{name in
            Row("bind-"+name,name,"keyboard"){[weak self] e in
                e.page(ViewPage("binding","Reserve "+name+"?","This key becomes your switch across apps until you reopen setup or quit. It may be unavailable in protected input.",[
                    e.backRow("Choose another"),
                    Row("arm","Connect "+name,"checkmark.circle"){_ in self?.arm(name)}
                ]))
            }
        }
        rows.append(engine.backRow())
        engine.page(ViewPage("bindings","Choose your switch","F13 leaves ordinary typing available. Use the key sent by your switch.",rows))
    }

    func arm(_ name:String){
        guard !safeOnly,AXIsProcessTrusted(),input.attach(name) else {
            welcome("Could not reserve "+name+". Check access or choose a different key.")
            return
        }
        hideMarks()
        hero=false;armed=true
        setupWindow.orderOut(nil)
        if let old=lastExternal,!old.isTerminated{_ = old.activate(options:[])}
        else { NSApp.yieldActivation(toApplicationWithBundleIdentifier:"com.apple.finder")
            _=NSRunningApplication.runningApplications(withBundleIdentifier:"com.apple.finder").first?.activate(options:[]) }
        let host=SystemPort()
        host.reserved=name
        host.suppressOverlays={ [weak self] in self?.overlay.orderOut(nil);self?.hideMarks() }
        system=host
        attach(host,profile:normal)
        engine.binding=name
        engine.resume(macSession)
        macSession=nil
        engine.home("Connected. Press "+name+" to begin.")
        DispatchQueue.main.asyncAfter(deadline:.now()+0.5){[weak self] in
            guard let self=self,self.armed,self.engine.current.id=="home",!self.engine.moving else{return}
            self.engine.home("Connected. Press "+name+" to begin.")
        }
    }
    private func handle(_ op:LocalOperation){
        switch op {
        case .practice:
            hero=false
            if !safeOnly && practiceSession==nil {
                var prefs=practiceProfile.settings;prefs.step=normal.settings.step
                try? practiceProfile.update(prefs)
            }
            attach(sandbox,profile:practiceProfile)
            engine.resume(practiceSession)
            practiceSession=nil
            engine.home("Practice desktop. Press once to start.")
        case .setup:welcome("Switch released. Drafts stay in memory until you quit.")
        case .begin:connect()
        case .quit:quit()
        case .settings:engine.setup()
        case .minimize:parked=true;engine.rest("Press to resume.");present()
        case .studio,.workshop,.demo,.rewrite:
            guard !safeOnly else{return}
            let name:String
            if case .demo=op {name="eleven"}else if case .workshop=op {name="workshop"}else if case .rewrite=op {name="rewrite"}else{name="studio"}
            if let url=Bundle.main.url(forResource:name,withExtension:"html"){
                engine.rest("Opened a local page. Return here for setup.")
                NSWorkspace.shared.open(url)
            }
        }
    }
    private func tick(){
        guard let e=engine else{return}
        if armed {
            let now=e.time()
            if now-lastCheck>1000 {
                lastCheck=now
                if !AXIsProcessTrusted(){welcome("Accessibility changed. Switch released.");return}
                if !e.isWorking,let pid=e.context?.pid,pid != system?.foregroundID {
                    e.invalidate("The front app changed. Check again.")
                }
            }
        }
        if e.moving || e.current.live != nil || e.current.sweep != nil || e.current.round != nil {e.tick();bar.progress()}
    }
    func hideMarks(){ for p in overlays{p.orderOut(nil)} }
    func present(){
        guard !layingOut,let engine=engine,let bar=bar else{return}
        layingOut=true
        defer {layingOut=false}
        bar.compact=parked
        let board=armed ? nil:MessagePanel(engine.current,highlighted:engine.lit)
        bar.separateMessage=board != nil
        if !armed,let content=setupWindow.contentView {
            let w=content.bounds.width-32
            bar.heightLimit=hero ? nil:min(content.bounds.height-258,engine.settings.large ? 408:370)
            let h=bar.height(width:w)
            let reserved=bar.heightLimit ?? h
            let space=max(100,content.bounds.height-reserved-51)
            let top=engine.settings.top && !hero
            bar.frame=NSRect(x:16,y:top ? content.bounds.height-h-14:15,width:w,height:h)
            bar.refresh(width:w)
            let viewRect=NSRect(x:16,y:top ? 15:reserved+29,width:w,height:space)
            // An editing sheet can use the free space. The underlying
            // practice target must keep exactly the same screen coordinates.
            practiceView.frame=board==nil ? viewRect:NSRect(x:16,y:top ? 15:h+29,width:w,height:max(100,content.bounds.height-h-51))
            let prior=sandbox.rect
            let newRect=Geometry.screen(setupWindow.convertToScreen(viewRect))
            sandbox.rect=newRect
            practiceView.configure(sandbox,hero:hero,granted:seenPermission,message:board)
            overlayLocal.frame=viewRect
            overlayLocal.origin=Point(newRect.x,newRect.y)
            overlayLocal.viewPage=engine.current
            overlayLocal.moment=engine.time()
            overlayLocal.selected=engine.lit
            overlayLocal.needsDisplay=true
            if prior != newRect && engine.context != nil && !hero && ["home","setup"].contains(engine.current.id) {engine.stack[engine.stack.count-1].target=sandbox.target()}
            return
        }
        guard armed else{return}
        let p=engine.current
        let screens=NSScreen.screens
        let aim=engine.lit?.marker?.mid ?? engine.lit?.cell?.mid ?? p.aim
        let desired=aim ?? p.frameGuide?.mid ?? p.target?.frame?.mid
        let active=screens.first{v in desired.map{Geometry.screen(v.frame).contains($0)} ?? false} ?? NSScreen.main ?? screens.first
        guard let screen=active else{return}
        let visible=screen.visibleFrame
        let width=parked ? CGFloat(210):min(1110,visible.width-24)
        bar.heightLimit=visible.height-24
        let height=bar.height(width:width)
        var top=engine.settings.top
        if let point=aim ?? p.frameGuide?.mid {
            let y=Geometry.zero-CGFloat(point.y)
            if y<visible.minY+height+35{top=true}
            if y>visible.maxY-height-35{top=false}
        }
        let x=parked ? visible.maxX-width-10:visible.midX-width/2
        let frame=NSRect(x:x,y:top ? visible.maxY-height-10:visible.minY+10,width:width,height:height)
        bar.refresh(width:width)
        overlay.setFrame(frame,display:true)
        if p.round != nil || p.sweep != nil {
            // During a timed pass, leave the entire screen visible.
            if overlay.isVisible {overlay.orderOut(nil)}
        } else if !overlay.isVisible {overlay.orderFrontRegardless()}
        if !parked && (p.region != nil || p.aim != nil || !p.spots.isEmpty || p.frameGuide != nil || engine.lit?.marker != nil) {
            while overlays.count<screens.count {
                let panel=FloatingPanel(clickable:false)
                panel.level=NSWindow.Level(rawValue:overlay.level.rawValue-1)
                panel.contentView=TargetLayer(frame:.zero)
                overlays.append(panel)
            }
            for (i,s) in screens.enumerated(){
                let panel=overlays[i],box=Geometry.screen(s.frame)
                panel.setFrame(s.frame,display:true)
                if let content=panel.contentView as? TargetLayer {
                    content.origin=Point(box.x,box.y);content.viewPage=p;content.selected=engine.lit
                    content.moment=engine.time()
                    content.needsDisplay=true
                }
                if !panel.isVisible{panel.orderFrontRegardless()}
            }
        }else {hideMarks()}
    }
}
@main struct Start {
    static func main(){
        let app=NSApplication.shared
        app.setActivationPolicy(.accessory)
        let driver=DesktopApp()
        app.delegate=driver
        withExtendedLifetime(driver){app.run()}
    }
}
