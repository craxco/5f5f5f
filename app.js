'use strict'
// ================= VERİ =================
const ANAHTAR = 'harcama-takip-v1' // eski veriler korunsun diye aynı anahtar
const KAT = ['Yemek', 'Ulaşım', 'Kırtasiye', 'Eğlence', 'Alışveriş', 'Diğer']
const RENK = ['#1f8a5b', '#3b82f6', '#a855f7', '#f59e0b', '#ef4444', '#64748b']
const KOL = { h: 'harcamalar', s: 'sabitler', b: 'borclar', g: 'hedefler', e: 'ekGelirler' }
const AYAD = ['Ocak', 'Şubat', 'Mart', 'Nisan', 'Mayıs', 'Haziran', 'Temmuz', 'Ağustos', 'Eylül', 'Ekim', 'Kasım', 'Aralık']

const bos = () => ({ gelir: 0, esik: 500, saatlik: 0, butceler: {}, ekGelirler: [], sabitler: [], borclar: [], hedefler: [], harcamalar: [] })
const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 6)
function gecerli(x) {
  if (!x || typeof x !== 'object' || !Array.isArray(x.sabitler) || !Array.isArray(x.harcamalar)) return null
  const v = Object.assign(bos(), x)
  for (const k of Object.values(KOL)) if (!Array.isArray(v[k])) v[k] = []
  v.butceler = v.butceler && typeof v.butceler === 'object' ? v.butceler : {}
  return v
}
function yukle() { try { const h = localStorage.getItem(ANAHTAR); return (h && gecerli(JSON.parse(h))) || bos() } catch { return bos() } }
function kaydet() {
  try { localStorage.setItem(ANAHTAR, JSON.stringify(veri)); navigator.storage && navigator.storage.persist && navigator.storage.persist() }
  catch { alert('Veri kaydedilemedi. Depolama dolu olabilir.') }
}

// ================= HESAP =================
const yerelTarih = (d = new Date()) => d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0')
const ayKey = d => yerelTarih(d).slice(0, 7)
const ayKaydir = (ay, n) => { const [y, m] = ay.split('-').map(Number); return ayKey(new Date(y, m - 1 + n, 1)) }
const kalanBorc = b => Math.max(0, b.toplam - b.odenen)

function aySonuc(v, ay) {
  const [y, m] = ay.split('-').map(Number)
  const ayGun = new Date(y, m, 0).getDate()
  const liste = v.harcamalar.filter(h => h.tarih.startsWith(ay))
  const gunluk = Array(ayGun).fill(0), kat = {}
  liste.forEach(h => { gunluk[+h.tarih.slice(8, 10) - 1] += h.tutar; kat[h.kategori] = (kat[h.kategori] || 0) + h.tutar })
  const toplam = gunluk.reduce((a, b) => a + b, 0)
  const gelir = v.gelir + v.ekGelirler.filter(g => g.tarih.startsWith(ay)).reduce((t, g) => t + g.tutar, 0)
  const sabit = v.sabitler.reduce((t, s) => t + s.tutar, 0) + v.borclar.filter(b => kalanBorc(b) > 0).reduce((t, b) => t + b.taksit, 0)
  return { ay, ayGun, liste, gunluk, kat, toplam, gelir, sabit, harcanabilir: gelir - sabit }
}

function ozet(v, simdi = new Date()) {
  const a = aySonuc(v, ayKey(simdi))
  const d = simdi.getDate()
  const kalan = a.harcanabilir - a.toplam
  const kalanGun = a.ayGun - d + 1
  const bugun = a.gunluk[d - 1]
  const gunlukHak = Math.max(0, (kalan + bugun) / kalanGun)
  const yuzde = a.harcanabilir > 0 ? a.toplam / a.harcanabilir * 100 : 100
  const gb = a.harcanabilir / a.ayGun
  const hafBas = yerelTarih(new Date(simdi.getFullYear(), simdi.getMonth(), d - 6))
  const hafta = v.harcamalar.filter(h => h.tarih >= hafBas).reduce((t, h) => t + h.tutar, 0)
  let seri = 0
  if (gb > 0) for (let i = d - 2; i >= 0 && a.gunluk[i] <= gb; i--) seri++
  const tahmin = a.toplam / d * a.ayGun
  return Object.assign(a, {
    kalan, kalanGun, bugun, gunlukHak, bugunKalan: gunlukHak - bugun, yuzde, hafta, haftaLimit: gb * 7, seri, tahmin, ortGun: a.toplam / d,
    durum: yuzde >= 90 ? 'kirmizi' : yuzde >= 70 ? 'sari' : 'yesil',
    mesaj: a.harcanabilir <= 0 ? 'Ayarlardan aylık gelirini gir.' : yuzde >= 100 ? 'Aylık limitini aştın. Yeni harcamadan önce bir düşün.'
      : yuzde >= 90 ? "Limitinin %90'ı bitti." : yuzde >= 70 ? "Limitinin %70'ini harcadın." : ''
  })
}

// ================= GRAFİKLER (kütüphanesiz SVG) =================
function cubuk(v, e, cizgi) {
  const W = 320, H = 120, m = Math.max(...v, cizgi || 0, 1), b = W / v.length
  return `<svg viewBox="0 0 ${W} ${H + 16}" class="grafik">` + v.map((x, i) => {
    const h = x / m * H
    return `<rect x="${i * b + 1}" y="${H - h}" width="${Math.max(b - 2, 1)}" height="${h}" rx="2" fill="${cizgi && x > cizgi ? 'var(--kirmizi)' : 'var(--yesil)'}"/>` +
      (e[i] ? `<text x="${i * b + b / 2}" y="${H + 12}" text-anchor="middle">${e[i]}</text>` : '')
  }).join('') + (cizgi ? `<line x1="0" x2="${W}" y1="${H - cizgi / m * H}" y2="${H - cizgi / m * H}" stroke="var(--sari)" stroke-dasharray="4"/>` : '') + '</svg>'
}
function halka(d) {
  const t = d.reduce((a, x) => a + x[1], 0), C = 2 * Math.PI * 40
  if (!t) return ''
  let o = 0
  return '<svg viewBox="0 0 100 100" class="halka">' + d.map(x => {
    const l = x[1] / t * C
    const s = `<circle cx="50" cy="50" r="40" fill="none" stroke="${x[2]}" stroke-width="16" stroke-dasharray="${l} ${C - l}" stroke-dashoffset="${-o}" transform="rotate(-90 50 50)"/>`
    o += l; return s
  }).join('') + '</svg>'
}
function kumulatif(a, gecen) {
  const W = 320, H = 120, kum = []
  a.gunluk.slice(0, gecen).reduce((t, x, i) => (kum[i] = t + x), 0)
  const max = Math.max(a.harcanabilir, ...kum, 1), n = a.ayGun - 1 || 1
  const y = x => H - Math.max(0, x) / max * H
  return `<svg viewBox="0 0 ${W} ${H + 4}" class="grafik">
    <line x1="0" y1="${y(0)}" x2="${W}" y2="${y(a.harcanabilir)}" stroke="var(--sari)" stroke-dasharray="4"/>
    <polyline fill="none" stroke="var(--yesil)" stroke-width="2.5" points="${kum.map((x, i) => `${i / n * W},${y(x)}`).join(' ')}"/></svg>`
}

// ================= YARDIMCILAR =================
const app = document.getElementById('app')
let veri = yukle(), sekme = 'ana', analizAy = ayKey(new Date())
const tl = n => Math.round(n).toLocaleString('tr-TR') + ' ₺'
const HARITA = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }
const esc = s => String(s).replace(/[&<>"']/g, c => HARITA[c])
const sayi = x => Number(String(x == null ? '' : x).replace(',', '.'))
const ilerle = (yuzde, renk) => `<div class="ilerle ${renk || ''}"><i style="width:${Math.min(100, Math.max(0, yuzde))}%"></i></div>`
const yakinMi = g => { const d = new Date().getDate(); return g >= d && g - d <= 3 }
const sil = (t, id) => `<button class="sil" data-sil="${t}:${id}" aria-label="Sil">Sil</button>`

function liste(h, silinebilir) {
  return '<ul class="liste">' + h.map(x => `<li><span><b>${tl(x.tutar)}</b> ${esc(x.kategori)}${x.not ? ' · ' + esc(x.not) : ''}<br><small>${x.tarih}</small></span>${silinebilir ? sil('h', x.id) : ''}</li>`).join('') + '</ul>'
}

// ================= EKRANLAR =================
function ana() {
  const o = ozet(veri)
  const son = [...veri.harcamalar].sort((a, b) => b.tarih.localeCompare(a.tarih)).slice(0, 5)
  const haf = o.haftaLimit > 0 ? o.hafta / o.haftaLimit * 100 : 100
  return `
    <section class="hero ${o.durum}"><p>Bu ay kalan</p><h1>${tl(o.kalan)}</h1>
      <div class="bar"><i style="width:${Math.min(100, o.yuzde)}%"></i></div>
      <small>Harcanabilir ${tl(o.harcanabilir)} (gelir ${tl(o.gelir)} − sabit ${tl(o.sabit)}) · harcanan ${tl(o.toplam)}</small></section>
    ${o.mesaj ? `<p class="uyari ${o.durum}">${o.mesaj}</p>` : ''}
    ${o.harcanabilir > 0 && o.tahmin > o.harcanabilir ? `<p class="uyari kirmizi">Bu hızla gidersen ay sonunda yaklaşık ${tl(o.tahmin - o.harcanabilir)} açık verirsin.</p>` : ''}
    <section class="blok"><p>Bugün harcayabileceğin</p>
      <h2 class="${o.bugunKalan < 0 ? 'eksi' : ''}">${tl(Math.max(0, o.bugunKalan))}</h2>
      <small>Günlük hakkın ${tl(o.gunlukHak)}, ayın bitmesine ${o.kalanGun} gün var.</small></section>
    <section class="blok"><p>Son 7 gün: ${tl(o.hafta)} / haftalık limit ${tl(o.haftaLimit)}</p>${ilerle(haf, haf >= 100 ? 'kirmizi' : haf >= 80 ? 'sari' : '')}</section>
    <div class="istat">
      <div><small>Ay sonu tahmini</small><b>${tl(o.tahmin)}</b></div>
      <div><small>Günlük ortalama</small><b>${tl(o.ortGun)}</b></div>
      <div><small>Seri (gün)</small><b>${o.seri} 🔥</b></div></div>
    <section class="blok"><p>Bunu alırsam ne olur?</p>
      <input id="sim" type="number" step="any" min="0" inputmode="decimal" placeholder="Tutar (₺)">
      <small id="sim-sonuc">Almayı düşündüğün tutarı yaz.</small></section>
    <section class="blok"><p>Son harcamalar</p>${son.length ? liste(son, false) : '<small>Henüz harcama yok. "Harcama" sekmesinden ekle.</small>'}</section>`
}

function harcama() {
  const o = ozet(veri)
  const ay = [...o.liste].sort((a, b) => b.tarih.localeCompare(a.tarih))
  return `
    <form id="f-harcama" class="blok">
      <label>Tutar (₺)<input name="tutar" type="number" step="any" min="0" inputmode="decimal" required autofocus></label>
      <label>Kategori<select name="kategori">${KAT.map(k => `<option>${k}</option>`).join('')}</select></label>
      <label>Not (isteğe bağlı)<input name="not" maxlength="40"></label>
      <button class="ana-btn">Harcamayı ekle</button></form>
    <section class="blok"><p>Bu ayın harcamaları</p>${ay.length ? liste(ay, true) : '<small>Bu ay henüz harcama eklemedin.</small>'}</section>`
}

function analiz() {
  const a = aySonuc(veri, analizAy), simdiAy = ayKey(new Date()), gecen = analizAy === simdiAy ? new Date().getDate() : a.ayGun
  const [y, m] = analizAy.split('-').map(Number)
  const dilim = Object.entries(a.kat).sort((x, z) => z[1] - x[1]).map(([k, t]) => [k, t, RENK[Math.max(0, KAT.indexOf(k)) % 6]])
  const alti = [5, 4, 3, 2, 1, 0].map(n => ayKaydir(analizAy, -n)).map(k => aySonuc(veri, k))
  const gb = a.harcanabilir > 0 ? a.harcanabilir / a.ayGun : 0
  const onceki = aySonuc(veri, ayKaydir(analizAy, -1)).toplam
  const fark = onceki > 0 ? Math.round((a.toplam - onceki) / onceki * 100) : null
  const enCok = dilim[0]
  return `
    <div class="ay-nav"><button data-ay="-1">◀</button><b>${AYAD[m - 1]} ${y}</b><button data-ay="1">▶</button></div>
    <div class="istat">
      <div><small>Harcanan</small><b>${tl(a.toplam)}</b></div>
      <div><small>Gelir</small><b>${tl(a.gelir)}</b></div>
      <div><small>Artan</small><b>${tl(a.harcanabilir - a.toplam)}</b></div></div>
    ${enCok || fark !== null ? `<p class="ipucu">${enCok ? `En çok harcadığın kategori ${esc(enCok[0])} (${tl(enCok[1])}, toplamın %${Math.round(enCok[1] / a.toplam * 100)}'i). ` : ''}${fark !== null ? `Geçen aya göre %${Math.abs(fark)} ${fark > 0 ? 'fazla' : 'az'} harcadın.` : ''}</p>` : ''}
    <section class="blok"><p>Kategorilere göre</p>
      ${dilim.length ? `<div class="satir ust">${halka(dilim)}<div>${dilim.map(d => `<div><span class="nokta" style="background:${d[2]}"></span>${esc(d[0])} ${tl(d[1])}</div>`).join('')}</div></div>` : '<small>Bu ay harcama yok.</small>'}</section>
    <section class="blok"><p>Günlük harcama ${gb ? '(sarı çizgi: günlük bütçen)' : ''}</p>${cubuk(a.gunluk, a.gunluk.map((_, i) => (i + 1) % 5 === 0 || i === 0 ? i + 1 : ''), gb)}</section>
    <section class="blok"><p>Birikimli harcama ve ideal çizgi</p>${kumulatif(a, gecen)}<small>Yeşil çizgi sarının altında kalırsa bütçedesin.</small></section>
    <section class="blok"><p>Son 6 ay</p>${cubuk(alti.map(x => x.toplam), alti.map(x => AYAD[+x.ay.slice(5) - 1].slice(0, 3)))}</section>
    <section class="blok"><p>Kategori bütçeleri</p>
      ${KAT.filter(k => veri.butceler[k] > 0).map(k => { const t = a.kat[k] || 0, p = t / veri.butceler[k] * 100
        return `<div>${esc(k)}: ${tl(t)} / ${tl(veri.butceler[k])}${ilerle(p, p >= 100 ? 'kirmizi' : p >= 80 ? 'sari' : '')}</div>` }).join('') || '<small>Ayarlar sekmesinden kategori bütçesi belirle.</small>'}</section>`
}

function planla() {
  const sirali = [...veri.sabitler].sort((a, b) => a.gun - b.gun)
  return `
    <form id="f-sabit" class="blok"><p>Sabit gider ekle</p>
      <label>Ad (yurt, abonelik, fatura...)<input name="ad" maxlength="30" required></label>
      <label>Aylık tutar (₺)<input name="tutar" type="number" step="any" min="0" inputmode="decimal" required></label>
      <label>Ödeme günü (1-31)<input name="gun" type="number" min="1" max="31" required></label>
      <button class="ana-btn">Ekle</button></form>
    ${sirali.length ? `<section class="blok"><p>Sabit giderlerin</p><ul class="liste">${sirali.map(s => `<li class="${yakinMi(s.gun) ? 'yakin' : ''}"><span><b>${esc(s.ad)}</b> ${tl(s.tutar)}<br><small>Her ayın ${s.gun}. günü${yakinMi(s.gun) ? ' · yaklaşıyor' : ''}</small></span>${sil('s', s.id)}</li>`).join('')}</ul></section>` : ''}
    <form id="f-borc" class="blok"><p>Borç ekle</p>
      <label>Ad (kime / ne borcu)<input name="ad" maxlength="30" required></label>
      <label>Toplam borç (₺)<input name="toplam" type="number" step="any" min="0" inputmode="decimal" required></label>
      <label>Aylık taksit (₺)<input name="taksit" type="number" step="any" min="1" inputmode="decimal" required></label>
      <label>Taksit günü (1-31)<input name="gun" type="number" min="1" max="31" required></label>
      <button class="ana-btn">Borç ekle</button></form>
    ${veri.borclar.map(b => { const k = kalanBorc(b), ay = k > 0 ? Math.ceil(k / b.taksit) : 0
      return `<section class="blok ${yakinMi(b.gun) && k > 0 ? 'yakin' : ''}"><b>${esc(b.ad)}</b>
        <small>Kalan ${tl(k)} / ${tl(b.toplam)} · taksit ${tl(b.taksit)} (her ayın ${b.gun}. günü)${k > 0 ? ` · yaklaşık ${ay} ay kaldı` : ' · bitti 🎉'}</small>
        ${ilerle(b.odenen / b.toplam * 100)}
        <div class="satir">${k > 0 ? `<button data-ode="${b.id}">Taksit ödedim</button>` : ''}${sil('b', b.id)}</div></section>` }).join('')}
    <form id="f-hedef" class="blok"><p>Birikim hedefi (acil durum fonu, laptop, telefon...)</p>
      <label>Hedef adı<input name="ad" maxlength="30" required></label>
      <label>Hedef tutar (₺)<input name="hedef" type="number" step="any" min="1" inputmode="decimal" required></label>
      <label>Kaç ayda? (isteğe bağlı)<input name="ay" type="number" min="1" inputmode="numeric"></label>
      <button class="ana-btn">Hedef ekle</button></form>
    ${veri.hedefler.map(g => { const p = g.birikim / g.hedef * 100, kal = Math.max(0, g.hedef - g.birikim)
      return `<section class="blok"><b>${esc(g.ad)}</b>
        <small>${tl(g.birikim)} / ${tl(g.hedef)} (%${Math.round(p)})${g.ay && kal > 0 ? ` · aylık ${tl(kal / g.ay)} ayırmalısın` : ''}</small>${ilerle(p)}
        <div class="satir"><button data-biriktir="${g.id}">Para ekle</button>${sil('g', g.id)}</div></section>` }).join('')}`
}

function ayar() {
  return `
    <form id="f-ayar" class="blok">
      <label>Aylık gelir (harçlık + burs + düzenli gelir)<input name="gelir" type="number" step="any" min="0" inputmode="decimal" value="${veri.gelir || ''}"></label>
      <label>"Gerçekten lazım mı?" eşiği (₺)<input name="esik" type="number" step="any" min="0" inputmode="decimal" value="${veri.esik}"></label>
      <label>Saatlik kazancın (₺, harcamayı çalışma saatine çevirir)<input name="saatlik" type="number" step="any" min="0" inputmode="decimal" value="${veri.saatlik || ''}"></label>
      <p>Aylık kategori bütçeleri (boş = limitsiz)</p>
      ${KAT.map(k => `<label>${k}<input name="b_${k}" type="number" step="any" min="0" inputmode="decimal" value="${veri.butceler[k] || ''}"></label>`).join('')}
      <button class="ana-btn">Kaydet</button></form>
    <form id="f-ek" class="blok"><p>Ek gelir (sadece bu aya eklenir)</p>
      <label>Ad (part-time, hediye...)<input name="ad" maxlength="30" required></label>
      <label>Tutar (₺)<input name="tutar" type="number" step="any" min="0" inputmode="decimal" required></label>
      <button class="ana-btn">Ek geliri ekle</button>
      ${veri.ekGelirler.length ? '<ul class="liste">' + veri.ekGelirler.map(g => `<li><span><b>${tl(g.tutar)}</b> ${esc(g.ad)}<br><small>${g.tarih}</small></span>${sil('e', g.id)}</li>`).join('') + '</ul>' : ''}</form>
    <section class="blok"><p>Yedek</p><small>Tarayıcı verisi silinebilir. Haftada bir yedek al.</small>
      <div class="satir"><button id="yedek-al">Yedek al</button><label class="dosya">Yedekten yükle<input id="dosya" type="file" accept="application/json" hidden></label></div>
      <button id="csv-al">Harcamaları Excel/CSV olarak indir</button></section>`
}

const SEKMELER = { ana: 'Ana', harcama: 'Harcama', analiz: 'Analiz', planla: 'Planla', ayar: 'Ayarlar' }
function render() {
  const y = window.scrollY
  app.innerHTML = `<main>${{ ana, harcama, analiz, planla, ayar }[sekme]()}</main><nav>${Object.keys(SEKMELER).map(k => `<button data-sekme="${k}" class="${k === sekme ? 'aktif' : ''}">${SEKMELER[k]}</button>`).join('')}</nav>`
  window.scrollTo(0, y)
}

// ================= "GERÇEKTEN LAZIM MI?" =================
function onay(tutar) {
  return new Promise(coz => {
    const d = document.createElement('dialog')
    const saat = veri.saatlik > 0 ? `<p>Bu, yaklaşık <b>${(tutar / veri.saatlik).toFixed(1)} saat</b> çalışmana denk geliyor.</p>` : ''
    d.innerHTML = `<h3>Gerçekten lazım mı?</h3><p>${tl(tutar)} büyük bir harcama. Birkaç saniye düşün.</p>${saat}
      <div class="satir"><button id="hayir">Vazgeç</button><button id="evet" class="ana-btn" disabled>Evet (5)</button></div>`
    document.body.appendChild(d); d.showModal()
    const evet = d.querySelector('#evet'); let s = 5
    const t = setInterval(() => { s--; if (s > 0) evet.textContent = `Evet (${s})`; else { evet.textContent = 'Evet, ekle'; evet.disabled = false; clearInterval(t) } }, 1000)
    const bitir = v => { clearInterval(t); d.close(); d.remove(); coz(v) }
    evet.onclick = () => bitir(true)
    d.querySelector('#hayir').onclick = () => bitir(false)
    d.addEventListener('cancel', () => bitir(false))
  })
}

// ================= OLAYLAR =================
function indir(ad, icerik, tur) {
  const a = document.createElement('a')
  a.href = URL.createObjectURL(new Blob([icerik], { type: tur })); a.download = ad; a.click(); URL.revokeObjectURL(a.href)
}

document.addEventListener('click', e => {
  const el = e.target.closest('button'); if (!el) return
  const d = el.dataset
  if (d.sekme) { sekme = d.sekme; window.scrollTo(0, 0) }
  else if (d.ay) analizAy = ayKaydir(analizAy, +d.ay)
  else if (d.sil) { const [t, id] = d.sil.split(':'); veri[KOL[t]] = veri[KOL[t]].filter(x => x.id !== id); kaydet() }
  else if (d.ode) { const b = veri.borclar.find(x => x.id === d.ode); if (b) { b.odenen = Math.min(b.toplam, b.odenen + b.taksit); kaydet() } }
  else if (d.biriktir) {
    const g = veri.hedefler.find(x => x.id === d.biriktir), t = sayi(prompt('Ne kadar ekliyorsun? (₺)'))
    if (g && t > 0) { g.birikim += t; kaydet() } else return
  }
  else if (el.id === 'yedek-al') return indir('harcama-yedek-' + yerelTarih() + '.json', JSON.stringify(veri, null, 2), 'application/json')
  else if (el.id === 'csv-al') {
    const satir = ['Tarih;Tutar;Kategori;Not', ...veri.harcamalar.map(h => [h.tarih, h.tutar, h.kategori, '"' + (h.not || '').replace(/"/g, '""') + '"'].join(';'))]
    return indir('harcamalar.csv', '\ufeff' + satir.join('\n'), 'text/csv')
  } else return
  render()
})

document.addEventListener('input', e => {
  if (e.target.id !== 'sim') return
  const x = sayi(e.target.value), o = ozet(veri), out = document.getElementById('sim-sonuc')
  if (!(x > 0)) { out.textContent = 'Almayı düşündüğün tutarı yaz.'; return }
  const yeniHak = Math.max(0, (o.kalan - x + o.bugun) / o.kalanGun)
  out.textContent = `Ay sonuna kalan ${tl(o.kalan - x)} olur, günlük hakkın ${tl(o.gunlukHak)} → ${tl(yeniHak)} düşer.` +
    (veri.saatlik > 0 ? ` (${(x / veri.saatlik).toFixed(1)} saatlik emek)` : '') + (o.kalan - x < 0 ? ' Bütçeni aşarsın!' : '')
})

document.addEventListener('change', async e => {
  const el = e.target; if (el.id !== 'dosya' || !el.files[0]) return
  try { const y = gecerli(JSON.parse(await el.files[0].text())); if (!y) throw 0; veri = y; kaydet(); sekme = 'ana'; render(); alert('Yedek yüklendi.') }
  catch { alert('Bu dosya geçerli bir yedek değil.') }
})

document.addEventListener('submit', async e => {
  e.preventDefault()
  const f = e.target, fd = new FormData(f), v = k => sayi(fd.get(k)), t = k => String(fd.get(k) || '').trim()
  if (f.id === 'f-harcama') {
    const tutar = v('tutar'); if (!(tutar > 0)) return
    if (veri.esik > 0 && tutar >= veri.esik && !(await onay(tutar))) return
    const kat = t('kategori')
    veri.harcamalar.push({ id: uid(), tutar, kategori: kat, tarih: yerelTarih(), not: t('not') })
    const lim = veri.butceler[kat], top = aySonuc(veri, ayKey(new Date())).kat[kat]
    if (lim > 0 && top > lim) alert(`${kat} bütçeni ${tl(top - lim)} aştın.`)
  } else if (f.id === 'f-sabit') {
    veri.sabitler.push({ id: uid(), ad: t('ad'), tutar: v('tutar'), gun: Math.min(31, Math.max(1, Math.round(v('gun')))) })
  } else if (f.id === 'f-borc') {
    if (!(v('toplam') > 0 && v('taksit') > 0)) return
    veri.borclar.push({ id: uid(), ad: t('ad'), toplam: v('toplam'), odenen: 0, taksit: v('taksit'), gun: Math.min(31, Math.max(1, Math.round(v('gun')))) })
  } else if (f.id === 'f-hedef') {
    veri.hedefler.push({ id: uid(), ad: t('ad'), hedef: v('hedef'), birikim: 0, ay: Math.round(v('ay')) || 0 })
  } else if (f.id === 'f-ek') {
    veri.ekGelirler.push({ id: uid(), ad: t('ad'), tutar: v('tutar'), tarih: yerelTarih() })
  } else if (f.id === 'f-ayar') {
    veri.gelir = v('gelir') || 0; veri.esik = v('esik') || 0; veri.saatlik = v('saatlik') || 0
    KAT.forEach(k => { veri.butceler[k] = v('b_' + k) || 0 })
    sekme = 'ana'
  }
  kaydet(); render()
})

if ('serviceWorker' in navigator && location.protocol.startsWith('http')) navigator.serviceWorker.register('sw.js')
render()
