// CLASSROOM micro:bit program — one for each MAXHUB, plugged into the panel's USB port.
// It listens for the weather board (main.ts) by micro:bit radio, passes each reading
// to the Weather Station app over USB, and repeats it by radio once so it reaches
// classrooms further down the corridor. The same program also works as a plain
// repeater: a micro:bit on a USB wall plug in the corridor.
//
// Setup in MakeCode (makecode.microbit.org):
//   1. New project -> switch to JavaScript -> paste this whole file.
//   2. Do NOT add the bluetooth extension.
//   3. Download to a micro:bit (V1 or V2) and plug it into the MAXHUB's USB port.
//
// LED screen: the middle light blinks each time a reading arrives (about every 10 s).
//   Button A: tick = heard the weather board in the last minute, cross = not hearing it.
//   Button B: signal strength of the last reading (-40 strong ... -95 very weak).

// Must match main.ts
const GROUP = 73
const MAGIC = 0x57

let lastSeq = -1
let lastHeard = -60000
let lastSignal = 0

radio.setGroup(GROUP)
radio.setTransmitPower(7)

// 235 with 1 decimal -> "23.5", -15 -> "-1.5", 12 with 2 decimals -> "0.12"
function dec(n: number, places: number): string {
    let sign = n < 0 ? "-" : ""
    let a = Math.abs(n)
    let div = places == 2 ? 100 : 10
    let frac = "" + (a % div)
    while (frac.length < places) frac = "0" + frac
    return sign + Math.idiv(a, div) + "." + frac
}

radio.onReceivedBuffer(function (b) {
    if (b.length < 13 || b[0] != MAGIC) return
    let s = b[1]
    if (s == lastSeq) return          // already have this reading
    lastSeq = s
    lastHeard = input.runningTime()
    lastSignal = radio.receivedPacket(RadioPacketProperty.SignalStrength)

    let t10 = b.getNumber(NumberFormat.Int16LE, 3)
    let h10 = b.getNumber(NumberFormat.UInt16LE, 5)
    let p10 = b.getNumber(NumberFormat.UInt16LE, 7)      // 0.1 hPa
    let u100 = b.getNumber(NumberFormat.UInt16LE, 9)
    let lightVal = b.getNumber(NumberFormat.UInt16LE, 11)

    // Weather board status (newer weather-board program only): sensors OK,
    // minutes switched on, how many classrooms it was passed through, signal.
    let status = ",R:" + lastSignal
    let sensorsOk = true
    if (b.length >= 17) {
        sensorsOk = b[13] == 1
        status = ",S:" + b[13] + ",UP:" + b.getNumber(NumberFormat.UInt16LE, 14) +
            ",HOP:" + (b[16] - b[2]) + status
    }

    // Same line the app has always read. Pressure stays in kPa (1013.2 hPa = 101.32 kPa).
    // If the sensors failed, send only the status so the app doesn't save zeros.
    if (sensorsOk) {
        serial.writeLine("T:" + dec(t10, 1) + ",H:" + dec(h10, 1) + ",P:" + dec(p10, 2) +
            ",U:" + dec(u100, 2) + ",L:" + lightVal + status)
    } else {
        serial.writeLine(status.substr(1))
    }

    led.plot(2, 2)

    // Repeat it once for classrooms further away, after a short random wait
    // so two classroom micro:bits don't talk over each other.
    let hops = b[2]
    if (hops > 1) {
        b[2] = hops - 1
        basic.pause(randint(20, 250))
        radio.sendBuffer(b)
    }
    basic.pause(150)
    led.unplot(2, 2)
})

input.onButtonPressed(Button.A, function () {
    if (input.runningTime() - lastHeard < 60000) {
        basic.showIcon(IconNames.Yes)
    } else {
        basic.showIcon(IconNames.No)
    }
    basic.pause(2000)
    basic.clearScreen()
})

input.onButtonPressed(Button.B, function () {
    if (input.runningTime() - lastHeard < 60000) {
        basic.showNumber(lastSignal)
    } else {
        basic.showIcon(IconNames.No)
        basic.pause(1500)
    }
    basic.clearScreen()
})
