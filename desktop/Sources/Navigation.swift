import Foundation

extension Engine {
    func keys(){
        guard let t=fresh(context) else{return}
        var rows=[Row]()
        for (j,group) in Stroke.sets.enumerated() {
            rows.append(Row("keys-\(j)",group.0,["arrow.up.and.down.and.arrow.left.and.right","scissors","globe","selection.pin.in.out"][j]) { e in
                e.keySet(group.0,group.1,t)
            })
        }
        rows.append(Row("chord","Build a shortcut","command"){e in e.modifiers([],t)})
        rows.append(Row("focused","Focused item","viewfinder"){e in e.load(.focused)})
        page(ViewPage("keys","Keys & shortcuts","Choose a key or combine modifiers.",rows+[backRow(),homeRow()],target:t))
    }

    func keySet(_ name:String,_ choices:[(String,Stroke)],_ t:Target){
        let scope="key."+name
        let rows=choices.enumerated().map{(i,pair) in
            Row("key-\(i)",pair.0,"keyboard",detail:pair.0==pair.1.label ? "":pair.1.label,key:pair.1.label){e in
                e.preview(.key(pair.1),t,learnKey:pair.1.label,learnContext:scope)
            }
        }
        catalog(name,rows,context:scope,target:t)
    }
    func modifiers(_ mask:Mods,_ t:Target,replace:Bool=false){
        let rows=Mods.available.map{pair in
            Row("mod-"+pair.0,pair.0,mask.contains(pair.1) ? "checkmark.circle.fill" : "circle") {e in
                e.modifiers(mask.symmetricDifference(pair.1),t,replace:true)
            }
        }
        let choose=Row("choose-key","Choose key","keyboard",detail:mask.title){e in e.pickKey(mask,t)}
        page(ViewPage("mods","Build a shortcut","Toggle any combination, then choose one key.",[choose]+rows+[backRow(),homeRow()],target:t),replace:replace)
    }
    func pickKey(_ mask:Mods,_ t:Target){
        let groups:[(String,[String])]=[
            ("Letters",Array("ABCDEFGHIJKLMNOPQRSTUVWXYZ").map(String.init)),
            ("Numbers",Array("0123456789").map(String.init)),
            ("Symbols",Array("-=[]\\;',./`").map(String.init)),
            ("Navigation",Stroke.locations),
            ("Function keys",(1...20).map{"F\($0)"})
        ]
        var rows=[Row]()
        for (i,g) in groups.enumerated() {
            rows.append(Row("group-\(i)",g.0,"keyboard",detail:mask.title){e in
                e.keySet(g.0,g.1.map{($0,Stroke($0,mask))},t)
            })
        }
        page(ViewPage("pick-key","Choose key","These are physical US key positions.",rows+[backRow(),homeRow()],target:t))
    }
    func scroll(){
        guard let t=fresh(context) else{return}
        let rows=Direction.allCases.map{ d in
            Row("scroll-"+d.rawValue,d.rawValue,"arrow."+d.rawValue.lowercased()){e in
                let options=[5,1,15].map{n in
                    Row("amount-\(n)",n==1 ? "One line":"\(n) lines","scroll"){e in e.preview(.scroll(d,n),t)}
                }
                e.page(ViewPage("distance","Scroll "+d.rawValue.lowercased(),"Scroll at the current pointer.",options+[e.backRow(),e.homeRow()],target:t))
            }
        }
        page(ViewPage("scroll","Scroll","Choose a direction for "+t.name+".",rows+[backRow(),homeRow()],target:t))
    }
    func apps(){
        guard let t=fresh(context) else{return}
        let rows=[
            Row("running","Switch app","square.stack.3d.up"){e in e.appList(running:true,t)},
            Row("launch","Open an app","square.grid.2x2"){e in e.appList(running:false,t)},
            Row("windows","Choose window","macwindow"){e in e.load(.windows)},
            Row("arrange","Arrange window","rectangle.split.2x1"){e in
                let entries=Tile.allCases.map {mode in
                    Row("tile-"+mode.rawValue,mode.rawValue,"macwindow"){e in e.preview(.tile(mode),t)}
                }
                e.catalog("Arrange window",entries,context:"resize",note:"Restore remembers one previous frame.",target:t)
            },
            Row("find","Find in app","magnifyingglass"){e in e.preview(.key(Stroke("F",.command)),t)},
            Row("cycle","Next window","arrow.triangle.2.circlepath",detail:"⌘`"){e in e.preview(.key(Stroke("`",.command)),t)}
        ]
        page(ViewPage("apps","Apps & windows","Choose an application or window.",rows+[backRow(),homeRow()],target:t))
    }
    func appList(running:Bool,_ t:Target){
        let choices=port.catalog().filter{!running || $0.running}
        let rows=choices.enumerated().map{(i,a) in
            Row("app-\(i)",a.title,a.running ? "circle.fill" : "app",detail:a.running ? "Open":"",key:a.id){e in
                e.preview(.open(a),t,learnKey:a.id,learnContext:running ? "running":"allapps")
            }
        }
        catalog(running ? "Switch app":"Open an app",rows,context:running ? "running":"allapps",note:rows.isEmpty ? "No matching apps.": "Check the name before opening.",target:t)
    }

    func beginPoint(from:Point?=nil){
        guard let t=fresh(context) else{return}
        guard !t.secure else {invalidate("Protected input. Leave the field first.");return}
        if t.displays.count==1,let d=t.displays.first {
            grid(d.bounds,target:t,from:from)
            return
        }
        let rows=t.displays.map{d in Row("screen-\(d.id)",d.title,"display",marker:d.bounds){e in e.grid(d.bounds,target:t,from:from)} }
        catalog("Which display?",rows,context:"displays",target:t)
    }
    func grid(_ region:Box,target t:Target,from:Point?){
        let parts=region.parts
        guard !parts.isEmpty else {pointOptions(region.mid,target:t,from:from);return}
        let cols=min(region.w,3)
        let side = cols==3 ? ["Left","Middle","Right"] : cols==2 ? ["Left","Right"] : [""]
        let rowCount=min(region.h,3)
        let level = rowCount==3 ? ["Top","Center","Bottom"] : rowCount==2 ? ["Top","Bottom"] : [""]
        var rows=[Row]()
        for (i,rect) in parts.enumerated(){
            let name=(level[i/cols]+" "+side[i%cols].lowercased()).trimmingCharacters(in:.whitespaces)
            rows.append(Row("zone-\(i)",name=="Center middle" ? "Center":name,"squareshape",detail:String(i+1),cell:rect){e in
                e.grid(rect,target:t,from:from)
            })
        }
        rows.append(Row("here",from==nil ? "Use center":"End here","scope",detail:region.mid.label){e in
            e.pointOptions(region.mid,target:t,from:from)
        })
        rows += [backRow("Wider"),homeRow()]
        if from != nil || !t.displays.contains(where:{$0.bounds==region}) {
            rows.append(Row("lines","Lines here","scope"){e in e.lineOptions(region,t,from:from)})
        }
        var p=ViewPage("grid",from==nil ? "Choose a region":"Drag destination","Narrow the area or use its center.",rows,target:t)
        p.region=region;p.aim=region.mid;p.from=from
        page(p)
    }
    func pointOptions(_ point:Point,target t:Target,from:Point?){
        if let start=from {preview(.mouse(.drag,start,point),t);return}
        var rows=MouseButton.allCases.map{button in
            Row("mouse-"+button.rawValue,button.rawValue,"cursorarrow.click"){e in
                if button == .drag {e.beginPoint(from:point)}
                else { e.preview(.mouse(button,point,nil),t) }
            }
        }
        rows.append(Row("nudge","Move one point","arrow.up.and.down.and.arrow.left.and.right"){e in e.nudge(point,t)})
        rows.append(Row("line-drag","Drag by line","move.3d"){e in e.aim(from:point)})
        var p=ViewPage("point","At "+point.label,"The cross marks the exact target.",rows+[backRow(),homeRow()],target:t)
        p.aim=point
        page(p)
    }
    func nudge(_ point:Point,_ t:Target,replace:Bool=false){
        var rows=[Row("use","Use this point","scope"){e in e.stack.removeLast(2);e.pointOptions(point,target:t,from:nil)}]
        for dir in Direction.allCases {
            let x=point.x+(dir == .left ? -1 : dir == .right ? 1 : 0)
            let y=point.y+(dir == .up ? -1 : dir == .down ? 1 : 0)
            if t.displays.contains(where:{$0.bounds.contains(Point(x,y))}){
                rows.append(Row("nudge-"+dir.rawValue,dir.rawValue,"arrow."+dir.rawValue.lowercased()){e in
                    e.nudge(Point(x,y),t,replace:true)
                })
            }
        }
        var page=ViewPage("nudge","Move one point",point.label,rows+[backRow(),homeRow()],target:t)
        page.aim=point
        self.page(page,replace:replace)
    }

    func update(_ modify:(inout Preferences)->Void){
        var copy=settings
        modify(&copy)
        do {try profile.update(copy);loadSettings();status="Updated"}
        catch {status="Could not save. The old settings have been kept."}
        setup(replace:true)
    }
    func setup(replace:Bool=false){
        var rows=[Row]()
        rows.append(Row("slower","Slower","tortoise",detail:String(format:"%.1f s",Double(clock.step)/1000)){e in
            e.update{$0.step=SwitchClock.speeds.first(where:{$0 > e.clock.step}) ?? 12000}
        })
        rows.append(Row("faster","Faster","hare"){e in
            e.update{p in p.step=SwitchClock.speeds.last(where:{$0 < e.clock.step}) ?? 800;p.debounce=min(p.debounce,500)}
        })
        rows.append(Row("safety","Timing & access","timer"){e in e.accessOptions()})
        rows.append(Row("predict","Learning","brain",detail:settings.learning ? settings.mode:"Off"){e in e.preferences()})
        rows.append(Row("place","Move bar","rectangle.topthird.inset.filled",detail:settings.top ? "At top":"At bottom"){e in e.update{$0.top.toggle()}})
        rows.append(Row("size","Larger type","textformat.size",detail:settings.large ? "On":"Off"){e in e.update{$0.large.toggle()}})
        if let shelf=rewriteShelf {rows.append(libraryButton(shelf))}
        rows.append(Row("rest-small","Park the bar","minus.circle"){e in e.action?(.minimize)})
        rows.append(Row("welcome","Switch setup","switch.2"){e in e.action?(.setup)})
        rows.append(Row("quit","Quit One Button","power"){e in e.quitPage()})
        page(ViewPage("setup","Settings","Change pace, placement or switch.",rows+[homeRow()],target:context),replace:replace)
    }
    func accessOptions(){
        var rows=[Row]()
        rows.append(Row("late","Check late presses","questionmark.circle",detail:"\(clock.boundary) ms"){e in
            e.pop();e.update{p in p.late=p.late==0 ? 220 : p.late==220 ? 380:0}
        })
        rows.append(Row("guard","Contact guard","shield",detail:"\(clock.guardMS) ms"){e in
            e.pop();e.update{p in p.debounce=[120,280,500,750].first(where:{$0>p.debounce && $0<(p.step+650)/2}) ?? 120}
        })
        rows.append(Row("speech","Speak choices","speaker.wave.2",detail:settings.speak ? "On":"Off"){e in
            if e.settings.speak{e.pop();e.update{$0.speak=false}}else{
                e.page(ViewPage("speech","Read choices aloud?","App names, labels and predictions may be heard by other people.",[
                    e.backRow("Cancel"),Row("allow","Turn on speech","speaker.wave.2"){e in e.pop();e.pop();e.update{$0.speak=true}}
                ],target:e.context))
            }
        })
        rows.append(Row("motion","Timer bar","timer",detail:settings.motion ? "On":"Off"){e in e.pop();e.update{$0.motion.toggle()}})
        page(ViewPage("timing","Timing & access","A late press can ask which adjacent item you meant.",rows+[backRow(),homeRow()],target:context))
    }
    func preferences(){
        let choices:[PlanPolicy]=[.regular,.strict,.guided]
        var rows=choices.map{policy in
            Row("mode-"+policy.rawValue,policy.rawValue,"list.bullet.indent"){e in
                e.pop();e.update{p in p.mode=policy.rawValue;p.learning=true}
            }
        }
        rows.append(Row("off","Turn off & forget","eye.slash"){e in
            e.next=NextAction();e.memory.forget();e.quickHistory=nil
            e.pop();e.update{$0.learning=false}
        })
        page(ViewPage("predict","Suggestions","Off clears grouping estimates and Quick choice. Tools you explicitly taught stay until disconnect.",rows+[backRow()],target:context))
    }
    func quitPage(){
        page(ViewPage("exit","Quit One Button?","Releases the switch. Unsaved text and teaching steps will be lost.",[
            backRow("Stay"),Row("yes","Quit now","power"){e in e.action?(.quit)}
        ],target:context))
    }
}
