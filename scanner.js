function scanItem(expected) {
  const box = document.createElement("dialog");
  box.setAttribute("aria-label", "Scan item QR");
  box.innerHTML =
    '<div class="row"><h2>Scan item QR</h2><button type="button">Close</button></div><p></p><video autoplay muted playsinline style="width:100%;max-height:48vh;background:#14243d;border-radius:10px"></video><p role="status">Waiting for camera permission…</p><small>Video stays on this device. Close to type a code instead.</small>';
  const video = box.querySelector("video"),
    status = box.querySelector("[role=status]");
  box.querySelector("p").textContent =
    expected == null
      ? "Show one SupplyDesk label to the camera."
      : "Expected " + code(expected) + " · " + db.items[expected].n;
  document.body.append(box);
  box.showModal();
  let stream, timer;
  const stop = () => {
    clearTimeout(timer);
    stream?.getTracks().forEach((track) => track.stop());
    video.srcObject = null;
  };
  const close = () => {
    stop();
    box.close();
  };
  const hide = () => {
    if (document.hidden) close();
  };
  document.addEventListener("visibilitychange", hide);
  window.addEventListener("pagehide", close);
  box.querySelector("button").onclick = close;
  box.onclose = () => {
    stop();
    document.removeEventListener("visibilitychange", hide);
    window.removeEventListener("pagehide", close);
    box.remove();
  };
  const fail = (error) => {
    stop();
    status.textContent =
      error.name === "NotAllowedError"
        ? "Camera permission denied. Allow camera access in site settings or type the code."
        : "Camera unavailable. Check your camera and use HTTPS or localhost, or type the code.";
  };
  async function start() {
    stream = await navigator.mediaDevices.getUserMedia({
      video: { facingMode: { ideal: "environment" } },
      audio: false,
    });
    if (!box.open) return stop();
    stream.getVideoTracks()[0].onended = () => fail({});
    video.srcObject = stream;
    await video.play();
    if (!box.open) return stop();
    const canvas = document.createElement("canvas"),
      ctx = canvas.getContext("2d", { willReadFrequently: true });
    status.textContent = "Keep the entire square visible and hold steady.";
    function frame() {
      if (!box.open) return;
      try {
        if (video.readyState >= 2 && video.videoWidth) {
          const scale = Math.min(
            1,
            800 / Math.max(video.videoWidth, video.videoHeight),
          );
          const w = Math.round(video.videoWidth * scale),
            h = Math.round(video.videoHeight * scale);
          if (canvas.width !== w || canvas.height !== h) {
            canvas.width = w;
            canvas.height = h;
          }
          ctx.drawImage(video, 0, 0, w, h);
          const hit = jsQR(ctx.getImageData(0, 0, w, h).data, w, h);
          if (hit) {
            const index = db.items.findIndex(
              (_, i) => code(i) === hit.data.trim().toUpperCase(),
            );
            if (index < 0)
              status.textContent = "Unknown item. Try a SupplyDesk label.";
            else if (expected != null && expected !== index)
              status.textContent =
                "Wrong item: " +
                db.items[index].n +
                ". Scan " +
                code(expected) +
                ".";
            else {
              close();
              if (expected == null) {
                pick.value = "All";
                query.value = code(index);
                list();
              } else
                document.getElementById("scan" + expected).value = code(index);
              return;
            }
          }
        }
        timer = setTimeout(frame, 180);
      } catch (error) {
        fail(error);
      }
    }
    frame();
  }
  start().catch(fail);
}

function openQrLabels() {
  const box = document.createElement("dialog");
  box.id = "qrLabels";
  box.setAttribute("aria-label", "Item QR labels");
  box.innerHTML =
    '<div class="row"><h2>Item QR labels</h2><button onclick="window.print()">Print</button><button onclick="this.closest(\'dialog\').close()">Close</button></div><div class="labelGrid">' +
    db.items
      .map(
        (x, i) =>
          '<div><img alt="" src="data:image/png;base64,' +
          labelImages[code(i)] +
          '"><b>' +
          code(i) +
          "</b><small>" +
          esc(x.n) +
          "</small></div>",
      )
      .join("") +
    "</div>";
  box.onclose = () => box.remove();
  document.body.append(box);
  box.showModal();
}
