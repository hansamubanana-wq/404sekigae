"use strict";

// 古書の銅版画。紙面の大きさに合わせて座標系を固定し、動画の時刻だけで再現する。
function vaultIllustration(canvas) {
  const c = canvas.getContext("2d");
  const tau = Math.PI * 2, ink = "#321e14", gold = "#ffedaf";
  function circle(r, width, fill, color = ink) {
    c.beginPath();
    c.arc(0, 0, r, 0, tau);
    if (fill) { c.fillStyle = fill; c.fill(); }
    if (width) { c.lineWidth = width; c.strokeStyle = color; c.stroke(); }
  }
  function ray(x, y, u, v, width, color = ink) {
    c.beginPath();
    c.moveTo(x, y);
    c.lineTo(u, v);
    c.lineWidth = width;
    c.strokeStyle = color;
    c.stroke();
  }
  function repeat(count, paint) {
    c.save();
    for (let i = 0; i < count; ++i) {
      paint(i);
      c.rotate(tau / count);
    }
    c.restore();
  }
  const coat = new Path2D("M-23 -49 L-28 -12 L-43 -5 L-42 6 L-92 26 Q-105 31 -108 64 L-123 198 L-91 198 L-76 101 L-80 206 L91 206 L75 91 L94 197 L123 195 L106 53 Q103 30 88 25 L42 7 L43 -7 L26 -15 L22 -50Z");
  const hat = new Path2D("M-49 -81 L-39 -143 Q-37 -154 -20 -151 Q2 -144 27 -151 Q39 -151 41 -139 L49 -83 Q113 -72 74 -62 Q0 -47 -78 -63 Q-108 -71 -49 -81Z");
  return (t, p) => {
    if (!c) return;
    const d = Math.min(devicePixelRatio, 2, 1440 / Math.max(1, canvas.clientWidth));
    const w = Math.round(canvas.clientWidth*d), h = Math.round(canvas.clientHeight*d);
    if (!w || !h) return;
    if (canvas.width !== w || canvas.height !== h) {
      canvas.width = w;
      canvas.height = h;
    }
    c.resetTransform();
    c.clearRect(0, 0, w, h);
    const k = Math.min(w, h) / 650;
    c.translate(w*.5, h*.46);
    c.scale(k, k);
    c.save();
    c.scale(.94 + .06*p, .94 + .06*p);
    const brass = c.createLinearGradient(-220 + p*160, -180, 185 + p*160, 180);
    ["#482d1e","#d2a664","#fff2be","#916337","#563521","#e4bc79"].forEach((v,i)=>brass.addColorStop(i/5,v));
    repeat(180, i => ray(254,0,258+30*Math.sin(i*47)**4,0,1,"#56321c99"));
    circle(247, 2);
    circle(239, 6, brass);
    circle(229, 2);
    repeat(32, () => {
      c.save();
      c.translate(211,0);
      circle(10,2,ink);
      circle(7,1,brass);
      ray(-4,0,4,0,2);
      c.restore();
    });
    circle(194,4,ink);
    c.rotate(.86*smoothGroove(t/2.7) - .52*smoothGroove((t-2.7)/1.22));
    repeat(120, i => ray(i%5 ? 174 : 158,0,187,0,i%5 ? 1.6 : 4,gold));
    circle(151,2,brass,gold);
    circle(143,3);
    repeat(144, () => ray(70,0,139,0,1,"#41231282"));
    c.rotate(1.6*smoothGroove((t-3.8)/1.8));
    repeat(6, () => {
      ray(30,0,124,0,17);
      ray(30,-2,124,-2,6,gold);
    });
    circle(121,16);
    circle(121,7,null,gold);
    circle(59,6,brass);
    circle(48,2);
    circle(34,4,ink);
    c.restore();

    // 前景の人物は扉より大きく移動。裾を細かい斜線に溶かす。
    c.save();
    c.translate(-67 + 42*p, 177 - 12*p);
    const size = .81 + .09*p;
    c.scale(size,size);
    const fade = c.createLinearGradient(0,44,0,174);
    fade.addColorStop(0,"#231610");
    fade.addColorStop(1,"#23161000");
    c.fillStyle = fade;
    c.fill(coat);
    c.save();
    c.clip(coat);
    for (let i=0; i<98; i++) ray(-122,i*3,124,i*3-100,1.3,fade);
    for (let i=0; i<22; i++) ray(40+i*3,10+i,31+i*3,25+i*2,1,"#edbd75aa");
    c.restore();
    ray(-42,5,0,25,2,"#b8814b");
    ray(0,25,42,6,2,"#ffe2a0");
    c.rotate(-.12*smoothGroove((t-4)/1.3));
    circleHead();
    c.restore();

    for (let i=0; i<54; i++) {
      const x = 295*Math.sin(i*52.7)+14*Math.sin(t+i);
      const y = ((i*113+700-t*(10+i%19))%630)-315;
      c.fillStyle = "rgba(255,245,190,"+(.39+.36*Math.sin(i+t*1.6))+")";
      c.beginPath();
      c.arc(x,y,1+i%4*.6,0,tau);
      c.fill();
    }
  };

  function circleHead() {
    c.fillStyle = "#241610";
    c.beginPath();
    c.ellipse(0,-57,35,46,0,0,tau);
    c.fill();
    c.lineWidth = 2;
    c.strokeStyle = "#f4d18c";
    c.stroke(hat);
    c.fill(hat);
    ray(-46,-89,44,-89,10,"#50311e");
    ray(-44,-81,46,-81,2,"#c49258");
    for (let i=0; i<11; i++) ray(37-i*2,-137,42-i*2,-101,1,"#c4925888");
  }
}
