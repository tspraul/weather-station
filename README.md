# Weather Station 天气站

A classroom weather station for Grade 3 science (NGSS 3-ESS2-1: *represent data in tables and graphical displays to describe typical weather conditions*).

- A **micro:bit V2** sits on the **DFRobot Micro:Environment Science V3.0 board** by a window or outside.
- Every 10 seconds it broadcasts temperature, humidity, air pressure, UV and light by **micro:bit radio**.
- Each classroom MAXHUB has its own **classroom micro:bit** plugged into a USB port. It hears the weather board, passes each reading to the **Weather Station app**, and repeats it by radio so it reaches classrooms further down the corridor.
- The app listens in the background and saves one reading every 10 minutes.
- No Wi-Fi, nothing for teachers to plug in or move. After setup, teachers just open the app.

```
weather board ))) classroom micro:bit ─USB─ MAXHUB
                        ))) repeats ))) classroom micro:bit ─USB─ MAXHUB  ...
```

The app has three pages, in English and Chinese:

| Page | What students do |
|---|---|
| **Now 现在** | See temperature, humidity, UV and light, and pick today's sky and wind (calm, light breeze, windy, very windy) |
| **Table 表格** | Read daily sky, wind, highs, lows and humidity, or any day hour by hour, and copy them into their own tables |
| **Graph 图表** | Choose what to graph, how many days and the scale (1, 2, 5 or 10 per line). Bars can be shown, shown with numbers, or left blank so students draw them with the MAXHUB pen |
| **Climate 气候** | **Is this normal?** compares our last week or month with a usual month in Shanghai · **Around the world** shows a world map of the chosen cities (equator, continents, oceans, this month's value) and their monthly climate graphs on the same scale · **Our year** builds our own climate graph, August to July · **Choose cities** lets each class tap cities on the map or search about 275 cities (English, Chinese or country) and pick up to 9, plus its home city |

---

## 1. The weather board micro:bit (once)

1. Go to **makecode.microbit.org** → **New Project**.
2. Switch to **JavaScript** at the top and replace everything with the contents of [`microbit/main.ts`](microbit/main.ts).
3. Don't add any extensions (radio is built in). If you reuse the old project, remove **bluetooth** and add **radio** (Extensions → search radio); MakeCode can't have both.
4. **Download** and copy the file to the micro:bit (V1, V1.5 or V2), and plug it into the weather board.
5. **Checking it from a distance:** every 10 seconds, as it broadcasts, the whole LED screen flashes once. A flashing **✗** instead means it is running but the sensors give no readings (check the micro:bit is pushed fully into the board). No flash for more than 10 seconds = no power. Bright sun can wash the flash out, so the surest check is the app: under **Last reading** on any classroom panel, **Weather board: working ✓** with its signal strength and how long it has been switched on. (Button A still shows ✓ / ✗ up close.)

## 2. A classroom micro:bit for each MAXHUB (once)

1. In MakeCode make a second project, switch to **JavaScript**, and paste [`microbit/classroom.ts`](microbit/classroom.ts). No extensions.
2. Download it to one micro:bit per classroom (V1 or V2 both work).
3. Plug each one into a USB port **on the MAXHUB's Android side** with a USB cable. The panel powers it. Leave it there for good, ideally where teachers won't knock it.
4. Its middle light blinks about every 10 seconds when it hears the weather board.
   - **Button A**: ✓ = heard the weather board in the last minute, ✗ = not hearing it.
   - **Button B**: signal strength of the last reading (about −40 is strong, −90 is very weak).

**Repeaters:** every classroom micro:bit also repeats each reading once, so the signal hops room to room down the corridor (up to 4 hops). If a room still can't hear it (button A shows ✗), put one more micro:bit running the same `classroom.ts` program on a USB wall plug in the corridor between that room and the others. A repeater on a wall plug keeps working even when a panel is switched off.

## 3. Install the app on each MAXHUB (once)

1. On the MAXHUB, download
   **https://github.com/tspraul/weather-station/releases/latest/download/weather-station.apk**
2. Open the downloaded file and tap **Install**.
3. Plug in the classroom micro:bit. Android asks whether to open **Weather Station**: tick **Always** / **Use by default** and tap **OK**. (Ticking it means the app is allowed to use the micro:bit from then on and opens on its own when the panel starts.)
4. Open **Weather Station**. Within about 10 seconds the status turns green (**Connected 已连接**).

**Updating:** download the same link again and install. Saved readings and settings are kept.

**Clearing the data:** tap **Clear data 清除数据** at the bottom of the app. A pop-up explains what will be deleted (all readings and sky/wind choices on that panel; settings are kept), and you have to press and hold the red button for 3 seconds, so a quick tap by a student can't wipe it.

**Which readings to show:** tap **Sensors 传感器** at the bottom of the app and switch temperature, humidity, air pressure, UV and light on or off. Turned-off readings disappear from the Now page, the tables and the graph choices, but are still saved. Each panel keeps its own choice. Air pressure starts off.

## 4. Placing the weather board

- **Where:** as central along the corridor as you can, so the furthest classroom is as few rooms away as possible.
- **Power:** a USB power bank into the micro:bit, or the board's battery input. A 10,000 mAh bank lasts several days. A USB wall plug by the window is best.
- **Shade:** keep it out of direct sun, or the temperature reads high. A vented box or a plastic plant-pot "hat" works.
- **Rain:** outside, keep it under an overhang or in a vented box with the openings facing down.

## Troubleshooting

| What you see | Try this |
|---|---|
| *Allow the micro:bit* | Tap **OK** on the pop-up and tick **Always**. No pop-up? Unplug the classroom micro:bit and plug it in again. |
| *Can't hear the weather board* | Press button A on the classroom micro:bit. ✗ = it can't hear the board: check the weather board has power (its button A should show ✓), then add a repeater micro:bit in the corridor. |
| *Listening…* for more than a minute | Same as above. |
| *micro:bit problem* | Unplug the classroom micro:bit and plug it in again. |
| Status stays *Looking for the board…* | No micro:bit is plugged in, so the app is trying the old Bluetooth way. Plug in the classroom micro:bit. Some MAXHUB USB ports belong to the built-in PC (OPS); try another port. |
| Temperature too high in the afternoon | The board is in the sun. Move it to shade. |

## How it works (for whoever maintains it)

- The map (`app/src/main/assets/worldmap.js`) is coastlines only, from Natural Earth (public domain), with no country borders.
- Climate averages live in `app/src/main/assets/climate.js`: the curated cities in `tools/cities.csv` plus every capital and city over 1.5 million people that has a weather station with long-term averages (`tools/build_city_list.py`). To add a city, add a row to `tools/cities.csv`, then run the **Climate data** action on GitHub (Actions → Climate data → Run workflow). It looks up the nearest weather station's 1991–2020 averages (Meteostat) and commits the updated file.

- `microbit/main.ts` reads the board over I2C (write `8` to `0x10`, read 22 bytes, same as DFRobot's extension) and broadcasts a 13-byte radio packet on group 73: magic `0x57`, sequence number, hops left, then temperature ×10, humidity ×10, pressure in 0.1 hPa, UV ×100 and light (16-bit little-endian).
- `microbit/classroom.ts` drops packets it has already seen (same sequence number), writes `T:23.5,H:48.2,P:101.32,U:0.12,L:530` to USB serial (115200 baud), and repeats the packet with one fewer hop after a random 20–250 ms wait.
- `app/` is a small Android app (Java, no libraries). `WeatherService` reads the USB micro:bit (`UsbLink`, plain Android USB host API talking CDC serial) and passes lines to `WeatherStore`, which saves `log.csv` every 10 minutes. If no micro:bit is on USB it falls back to the old Bluetooth connection (an older `main.ts` that used the bluetooth extension), so either weather-board program works. The screens are one web page (`app/src/main/assets/index.html`) talking to Java through `window.Weather`.
- Opening `index.html` in a normal browser shows practice data, so you can work on the screens without a panel.
- Every push to `main` builds the APK on GitHub Actions and replaces the **latest** release. The signing key (`app/weather.keystore`, password `weatherstation`) is in the repo on purpose, so updates install over the old version.
