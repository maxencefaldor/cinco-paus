import AppKit
import CoreGraphics
import Foundation

// Usage: cinco_driver <action> [<action> ...]
// Actions:
//   move:north|south|east|west
//   cast:<wand 0..4>:north|south|east|west
//   shot:<path>

for app in NSWorkspace.shared.runningApplications where app.bundleIdentifier == "com.mightyvision.cinco" {
    app.activate(options: [.activateAllWindows])
}
usleep(250_000)

guard let list = CGWindowListCopyWindowInfo([.optionOnScreenOnly, .excludeDesktopElements], kCGNullWindowID) as? [[String: Any]] else {
    fputs("Failed to query CGWindowList\n", stderr)
    exit(1)
}
var bestWid = -1
var bestBounds: [String: Any] = [:]
var bestH = -1
for w in list where (w[kCGWindowOwnerName as String] as? String ?? "").localizedCaseInsensitiveContains("Cinco") {
    let h = (w[kCGWindowBounds as String] as? [String: Any])?["Height"] as? Int ?? 0
    if h > bestH {
        bestH = h
        bestWid = w[kCGWindowNumber as String] as? Int ?? -1
        bestBounds = w[kCGWindowBounds as String] as? [String: Any] ?? [:]
    }
}
guard bestWid >= 0 else {
    fputs("CincoPaus window not found\n", stderr)
    exit(1)
}

let wx = Double(bestBounds["X"] as? Int ?? 0)
let wy = Double(bestBounds["Y"] as? Int ?? 0)
let src = CGEventSource(stateID: .hidSystemState)

let wandX: [Double] = [107.0, 201.0, 295.0, 390.0, 484.0]

func delta(_ dir: String) -> (Double, Double) {
    switch dir {
    case "north": return (0.0, -160.0)
    case "south": return (0.0, 160.0)
    case "east":  return (160.0, 0.0)
    case "west":  return (-160.0, 0.0)
    default:
        fputs("Invalid dir: \(dir)\n", stderr)
        exit(2)
    }
}

func drag(_ p0: CGPoint, _ p1: CGPoint, steps: Int = 14, holdBeforeUpUs: UInt32 = 0) {
    CGEvent(mouseEventSource: src, mouseType: .mouseMoved, mouseCursorPosition: p0, mouseButton: .left)?.post(tap: .cghidEventTap)
    usleep(30_000)
    CGEvent(mouseEventSource: src, mouseType: .leftMouseDown, mouseCursorPosition: p0, mouseButton: .left)?.post(tap: .cghidEventTap)
    usleep(40_000)
    for step in 1...steps {
        let t = Double(step) / Double(steps)
        let p = CGPoint(x: p0.x + (p1.x - p0.x) * t, y: p0.y + (p1.y - p0.y) * t)
        CGEvent(mouseEventSource: src, mouseType: .leftMouseDragged, mouseCursorPosition: p, mouseButton: .left)?.post(tap: .cghidEventTap)
        usleep(18_000)
    }
    if holdBeforeUpUs > 0 {
        usleep(holdBeforeUpUs)
    }
    CGEvent(mouseEventSource: src, mouseType: .leftMouseUp, mouseCursorPosition: p1, mouseButton: .left)?.post(tap: .cghidEventTap)
}

func tap(_ pt: CGPoint, clickCount: Int64 = 1, holdUs: UInt32 = 40_000) {
    if let mv = CGEvent(mouseEventSource: src, mouseType: .mouseMoved, mouseCursorPosition: pt, mouseButton: .left) {
        mv.post(tap: .cghidEventTap)
    }
    usleep(30_000)
    if let dn = CGEvent(mouseEventSource: src, mouseType: .leftMouseDown, mouseCursorPosition: pt, mouseButton: .left) {
        dn.setIntegerValueField(.mouseEventClickState, value: clickCount)
        dn.post(tap: .cghidEventTap)
    }
    usleep(holdUs)
    if let up = CGEvent(mouseEventSource: src, mouseType: .leftMouseUp, mouseCursorPosition: pt, mouseButton: .left) {
        up.setIntegerValueField(.mouseEventClickState, value: clickCount)
        up.post(tap: .cghidEventTap)
    }
}

func runCommand(_ arg: String) {
    let parts = arg.split(separator: ":", maxSplits: 2).map(String.init)
    guard !parts.isEmpty else { return }
    switch parts[0] {
    case "move":
        let (dx, dy) = delta(parts[1])
        let p0 = CGPoint(x: wx + 295.0, y: wy + 474.0)
        drag(p0, CGPoint(x: p0.x + dx, y: p0.y + dy))
        usleep(950_000)
    case "fastmove":
        let (dx, dy) = delta(parts[1])
        let p0 = CGPoint(x: wx + 295.0, y: wy + 474.0)
        drag(p0, CGPoint(x: p0.x + dx, y: p0.y + dy), steps: 10)
        usleep(250_000)
    case "cast", "fastcast":
        // cast:<wand 0..4>:<north|south|east|west>[:<wiz_x>:<wiz_y>]
        // In Cinco Paus, casting a wand drags it directly from the wand rack onto a tile in `dir` from the Wizard.
        guard let w = Int(parts[1]), (0..<5).contains(w) else {
            fputs("Invalid wand index\n", stderr)
            exit(2)
        }
        let sub = parts[2].split(separator: ":").map(String.init)
        let dir = sub[0]
        let wxTile = sub.count >= 3 ? (Int(sub[1]) ?? 2) : 2
        let wyTile = sub.count >= 3 ? (Int(sub[2]) ?? 2) : 2
        let tileX: [Double] = [107.0, 201.0, 295.0, 390.0, 484.0]
        let tileY: [Double] = [287.0, 381.0, 474.0, 567.0, 640.0]
        let (tx, ty): (Int, Int) = switch dir {
        case "north": (wxTile, max(0, wyTile - 1))
        case "south": (wxTile, min(4, wyTile + 1))
        case "east":  (min(4, wxTile + 1), wyTile)
        case "west":  (max(0, wxTile - 1), wyTile)
        default: (wxTile, wyTile)
        }
        let p0 = CGPoint(x: wx + wandX[w], y: wy + 125.0)
        let p1 = CGPoint(x: wx + tileX[tx], y: wy + tileY[ty])
        if parts[0] == "fastcast" {
            drag(p0, p1, steps: 15, holdBeforeUpUs: 200_000)
            usleep(200_000)
        } else {
            drag(p0, p1, steps: 16, holdBeforeUpUs: 200_000)
            usleep(2_800_000)
        }
    case "tap":
        // tap:<x>:<y> (window-relative coordinates)
        let sub = parts[1].split(separator: ":").map(String.init)
        let tx = Double(sub.first ?? parts[1]) ?? 295.0
        let ty = Double(parts.count >= 3 ? parts[2] : (sub.count >= 2 ? sub[1] : "474.0")) ?? 474.0
        tap(CGPoint(x: wx + tx, y: wy + ty))
        usleep(950_000)
    case "dbltap":
        // dbltap:<x>:<y> (fast double-tap)
        let sub = parts[1].split(separator: ":").map(String.init)
        let tx = Double(sub.first ?? parts[1]) ?? 295.0
        let ty = Double(parts.count >= 3 ? parts[2] : (sub.count >= 2 ? sub[1] : "474.0")) ?? 474.0
        let pt = CGPoint(x: wx + tx, y: wy + ty)
        tap(pt, clickCount: 1, holdUs: 35_000)
        usleep(100_000)
        tap(pt, clickCount: 2, holdUs: 35_000)
        usleep(1_200_000)
    case "hold":
        // hold:<x>:<y>:<ms>
        let sub = parts.dropFirst().joined(separator: ":").split(separator: ":").map(String.init)
        let tx = Double(sub[0]) ?? 295.0
        let ty = Double(sub[1]) ?? 400.0
        let ms = UInt32(sub.count >= 3 ? (Int(sub[2]) ?? 500) : 500)
        let pt = CGPoint(x: wx + tx, y: wy + ty)
        CGEvent(mouseEventSource: src, mouseType: .mouseMoved, mouseCursorPosition: pt, mouseButton: .left)?.post(tap: .cghidEventTap)
        usleep(30_000)
        CGEvent(mouseEventSource: src, mouseType: .leftMouseDown, mouseCursorPosition: pt, mouseButton: .left)?.post(tap: .cghidEventTap)
        usleep(ms * 1_000)
        CGEvent(mouseEventSource: src, mouseType: .leftMouseUp, mouseCursorPosition: pt, mouseButton: .left)?.post(tap: .cghidEventTap)
        usleep(950_000)
    case "drag":
        // drag:<x0>:<y0>:<x1>:<y1>
        let sub = parts.dropFirst().joined(separator: ":").split(separator: ":").map(String.init)
        guard sub.count >= 4,
              let x0 = Double(sub[0]), let y0 = Double(sub[1]),
              let x1 = Double(sub[2]), let y1 = Double(sub[3]) else {
            fputs("Invalid drag coords\n", stderr)
            exit(2)
        }
        drag(CGPoint(x: wx + x0, y: wy + y0), CGPoint(x: wx + x1, y: wy + y1), steps: 16, holdBeforeUpUs: 150_000)
        usleep(1_200_000)
    case "wait":
        let ms = UInt32(Int(parts[1]) ?? 500)
        usleep(ms * 1_000)
    case "shot":
        let p = Process()
        p.executableURL = URL(fileURLWithPath: "/usr/sbin/screencapture")
        p.arguments = ["-l", "\(bestWid)", "-o", "-x", parts[1]]
        try? p.run()
        p.waitUntilExit()
    case "pressshot":
        // pressshot:<x>:<y>:<path>
        let sub = parts.dropFirst().joined(separator: ":").split(separator: ":", maxSplits: 2).map(String.init)
        let tx = Double(sub[0]) ?? 120.0
        let ty = Double(sub[1]) ?? 760.0
        let path = sub[2]
        let pt = CGPoint(x: wx + tx, y: wy + ty)
        CGEvent(mouseEventSource: src, mouseType: .mouseMoved, mouseCursorPosition: pt, mouseButton: .left)?.post(tap: .cghidEventTap)
        usleep(30_000)
        CGEvent(mouseEventSource: src, mouseType: .leftMouseDown, mouseCursorPosition: pt, mouseButton: .left)?.post(tap: .cghidEventTap)
        usleep(300_000)
        let p = Process()
        p.executableURL = URL(fileURLWithPath: "/usr/sbin/screencapture")
        p.arguments = ["-l", "\(bestWid)", "-o", "-x", path]
        try? p.run()
        p.waitUntilExit()
        CGEvent(mouseEventSource: src, mouseType: .leftMouseUp, mouseCursorPosition: pt, mouseButton: .left)?.post(tap: .cghidEventTap)
        usleep(300_000)
    default:
        fputs("Unknown command: \(arg)\n", stderr)
        exit(2)
    }
}

if CommandLine.arguments.count == 2 && CommandLine.arguments[1] == "repl" {
    while let line = readLine() {
        let trimmed = line.trimmingCharacters(in: .whitespacesAndNewlines)
        if trimmed == "quit" { break }
        if !trimmed.isEmpty {
            runCommand(trimmed)
        }
        print("OK")
        fflush(stdout)
    }
} else {
    for arg in CommandLine.arguments.dropFirst() {
        runCommand(arg)
    }
}
