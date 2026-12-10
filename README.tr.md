<div align="center">

<img src="assets/screenshots/gp-hero.jpg" width="100%" alt="GravityPrism — Antigravity için Optik Arayüz, Hareket ve Üretkenlik Paketi" />

<br />

# GravityPrism

**Antigravity için Koyu Grafit Optik Arayüz, Canvas Hareket Fiziği ve Üretkenlik Paketi**

[English](./README.md) · **Türkçe** · [Değişiklik Günlüğü](./CHANGELOG.md) · [Sürümler](https://github.com/hypsunk/GravityPrism/releases)

<p>
  <a href="https://github.com/hypsunk/GravityPrism/releases/latest"><img src="https://img.shields.io/badge/S%C3%BCr%C3%BCm-v2.0.10-2563eb?style=for-the-badge&logo=github" alt="GravityPrism v2.0.10" /></a>
  <img src="https://img.shields.io/badge/Platform-Windows%20%7C%20macOS%20%7C%20Linux-1e293b?style=for-the-badge" alt="Platform" />
  <img src="https://img.shields.io/badge/Node-%3E%3D22.0.0-0f172a?style=for-the-badge&logo=node.js&logoColor=white" alt="Node >= 22" />
  <a href="./LICENSE"><img src="https://img.shields.io/badge/Lisans-GPL--3.0-6366f1?style=for-the-badge" alt="Lisans: GPL-3.0" /></a>
</p>

<br />

<img src="assets/screenshots/gp-showcase.webp" width="100%" alt="GravityPrism Canlı Vitrin — Dark Graphite, Abyssal Iris, Warm Obsidian, Monochrome temaları ve 7 animasyonlu Canvas Effort Slider" />
<sub><b>Canlı Kayıt</b> · Gerçek zamanlı tema geçişleri (Dark Graphite, Abyssal Iris, Warm Obsidian, Monochrome) ve Model Seçici içindeki 7 animasyonlu Canvas Effort Slider stili.</sub>

</div>

---

## Çalışma Alanına Genel Bakış

GravityPrism; katmanlı **Koyu Grafit** cam estetiği, `900px` ikiz cam sohbet düzeni, hareket duyarlı ASCII arka planı, canlı havuz telemetrisi ve tekli/çift bölmeli çalışmalarda sıfır kasma sunan akıcı arayüz deneyimiyle Antigravity'yi baştan sona güçlendirir.

<div align="center">
  <img src="assets/screenshots/gp-workspace.png" width="100%" alt="GravityPrism Koyu Grafit çalışma alanı, ikiz cam sohbet kartı, canlı telemetri çubuğu ve Overview paneli" />
</div>

<br />

| Yüzey | Tasarım ve Davranış |
| :--- | :--- |
| **Katmanlı Koyu Grafit** | Sert zift siyahı yerine göz yormayan kalibre edilmiş grafit derinliği (`#121318` kenar çubuğu · `#16171D` ana kabuk · `#191B22` içerik · `#21232C` cam kartlar), başlıkla bütünleşik sağ üst yan panel düğmesi, **Daylight Crystal** ve **Alabaster** aydınlık tema seçenekleri. |
| **İkiz Cam 900px Düzen** | Sohbet akışı ve yüzen composer kartını aynı cam çerçevede ortalar; tam ekran artifact yüzen composer hapını düzenli tutar, Overview paneli açıkken dahi Markdown tabloları kırpılmadan hizalanır. |
| **4 Renkli Gemini Spark** | Gemini ve Orchestrator modellerinde sıfır layout maliyetli GPU-composited 4 renkli Spark simgesi, tekil simge tekilleştirmesi (`Antigravity v2.38.0+`), kırpılmayan tam model adları ve simetrik `28×28` simge hapları. |
| **Sıfır Kasma 240Hz Yazım & Hover** | Yazma mutasyonlarını ve Base UI / Floating UI portallarını (`#ag-prism-portal-host`) izole ederek hızlı kenar çubuğu HoverCard geçişlerindeki tam sayfa `BODY` stil yeniden hesaplamalarını ve boşta SVG layout yükünü ortadan kaldırır. |

---

## Optik Hareket, Effort Slider'lar & Canlı Telemetri

Canlı önizlemeli **7 animasyonlu HTML5 Canvas Effort Slider** stilinden dilediğini seç, alt çubuktan canlı **5 saatlik (`5h`)** ve **haftalık (`7d`)** kalan kota yüzdelerini takip et, bağlam doluluğunu **512K WebGL2 sıvı tüpünde** anlık izle.

<div align="center">
  <img src="assets/screenshots/gp-composer-effort.png" width="92%" alt="GravityPrism Model Seçici, Supernova Canvas Effort Slider, 4 renkli Gemini Spark ve canlı 5h/7d telemetri" />
</div>

- **7 Animasyonlu Canvas Effort Slider (+ Classic):** `Classic` yanında `Prism Beam`, `Ferrofluid`, `Gravity Well`, `Oscilloscope`, `Plasma Arc`, `Supernova` ve `Firefly Swarm` — açık/koyu canlı önizleme, `60 / 120 / 180 / native` hedef FPS hızı ve işletim sistemi reduced-motion açıkken dahi açık Prism hareket desteğiyle.
- **Renk Kodlu Canlı Kota Göstergesi:** Sade `c %` önbellek oranı yanında `%35` altında sarıya, `%15` altında kırmızıya dönen canlı `5h` / `7d` göstergeleri; tıklandığında detaylı havuz kartını açar.
- **Model Bazlı Effort Belleği:** Her model ve Orchestrator profili için son seçtiğin akıl yürütme seviyesini ayrı ayrı hatırlar.

---

## Kalıcı Proje Pinleme, Gizleme & Kontrol Merkezi

Antigravity'nin dahili depolamasına dokunmadan projelerini düzenli tut; tüm tema, hareket ve üretkenlik modüllerini **Settings → Appearance → GravityPrism** altındaki tek bir Kontrol Merkezinden yönet.

<table>
  <tr>
    <td width="35%" align="center" valign="top">
      <img src="assets/screenshots/gp-sidebar-pin.png" width="100%" alt="GravityPrism Sol Kenar Çubuğu Proje Pinleme, Gizleme ve Gizli Projeler cam penceresi" />
      <br />
      <sub><b>Kalıcı Pinleme, Gizleme ve Sürükle-Bırak</b></sub>
    </td>
    <td width="65%" align="center" valign="top">
      <img src="assets/screenshots/gp-settings-modules.png" width="100%" alt="GravityPrism Kontrol Merkezi, 7 animasyonlu Effort Slider önizlemesi ve modül anahtarları" />
      <br />
      <sub><b>GravityPrism Kontrol Merkezi &amp; Canlı Slider Önizlemesi</b></sub>
    </td>
  </tr>
</table>

- **Proje Pinleme & Tek Tık Sohbet Pini Kaldırma:** Önemli projeleri yerel aç/kapa davranışıyla en üste sabitle (pin kaldırıldığında eski konumuna döner), pinli sohbetlerin üzerine gelindiğinde Arşiv yerine doğrudan **Pini Kaldır (Unpin)** düğmesini kullan (pinsiz satırlar ve `⋮` menüsü korunur) ve pin/gizle/menü tıklamaları sonrası odak otomatik temizlendiği için hover ikonları takılı kalmadan temizce kapanır (klavye `Tab` gezinmesi korunur).
- **0px Boşluksuz Gizleme, Sabit Proje Ekle & Akıcı Sürükle-Bırak:** Kullanmadığın projeleri boşluk bırakmadan gizle, her zaman görünür **Yeni Proje Oluştur** düğmesinin yanındaki `👁 N` cam penceresinden geri aç ve projeleri yüzen kartla sırala. Durum eklentinin kendi `sidebar-projects.json` dosyasında güvenle saklanır.
- **Antigravity v2.38.0+ Uyumluluğu:** Kenar çubuğu özelleştirme menülerindeki satır içi anahtarları (`menuitemcheckbox` / `role="switch"`) ve kontrastı korur, çift model simgelerini tekilleştirir ve 9 dilde Channel 1 paketini `580 KB` altında tutar.
- **Evrensel Sohbet İçi (Inline) Diff:** Yalnızca Git depolarında değil, `.gemini` ve Git dışı tüm adımlarda `getCodeActionDiff` ile doğrudan sohbet içinde diff önizlemesi açar; veri yoksa otomatik yan panel görünümüne devreder.
- **Omni Önizleme & Çalışma Araçları:** PDF, SVG, CSV ve video dosyaları için akışlı önizleme, uzun kod bloklarını katlama, konuşma taslağı (outline), akıcı yazma imleci ve sağ tık `/btw` menüsü.

---

## Kurulum

### Hazır Kurulum Paketleri (Önerilen)

[**Son Sürüm**](https://github.com/hypsunk/GravityPrism/releases/latest) sayfasından platformunuza uygun paketi indirip çalıştırabilirsiniz (her sürümde bütünlük doğrulaması için `SHA256SUMS.txt` yer alır):

- **Windows:** `gravity-prism-installer.exe` (tek tık bağımsız kurulum)
- **macOS (Universal):** `Obsidian-Prism-macOS-universal.dmg`
- **Linux (Taşınabilir):** `obsidian-prism-linux-portable.tar.gz`

### Kaynaktan Kurulum

> Ön koşul: **Node.js `>= 22.0.0`**

```bash
git clone https://github.com/hypsunk/GravityPrism.git
cd GravityPrism

# Eklentiyi ~/.gemini/config/plugins/obsidian-prism konumuna kur ve arka plan servisini başlat
npm run install:plugin

# Kurulum ve arka plan servisi durumunu doğrula
node tools/install-plugin.cjs --status
```

Kurulum sonrasında Antigravity içinde **Settings → Appearance → GravityPrism** bölümünden tema, animasyon, telemetri ve modül ayarlarını özelleştirebilirsiniz.

### Kaldırma

```bash
npm run remove
```

### Windows Kurulum Paketini Yerelde Derleme

```bash
npm run build:installer
```

---

## Renk Paleti Referansı

| Token | Hex | Yüzey |
| :--- | :--- | :--- |
| `--sidebar` | `#121318` | Sol gezinme ve projeler şeridi |
| `--background` | `#16171D` | Ana pencere ve çalışma alanı kabuğu |
| `--content` | `#191B22` | İkincil paneller ve bölünmüş görünümler |
| `--card` / `--muted` | `#21232C` | Yüzen sohbet kartı, composer ve pencereler |
| `--bubble` / `--elevated` | `#20222B` · `#282B36` | Kullanıcı mesaj balonları ve yükseltilmiş yüzeyler |

---

## Lisans

GravityPrism, **[GNU General Public License v3.0 (`GPL-3.0-only`)](./LICENSE)** altında dağıtılan özgür ve açık kaynaklı bir yazılımdır.

<details>
<summary>Açık Kaynak Bildirimleri ve Bağımsızlık Beyanı</summary>

<br />

> GravityPrism bağımsız bir açık kaynak projesidir; Google LLC ile herhangi bir resmi bağı, sponsorluğu veya onayı yoktur.
> Obsidian Prism is an independent open-source project and is not affiliated with or endorsed by Google LLC.

Telif hakkı, atıf ve üçüncü parti bileşen bildirimleri [`NOTICE`](./NOTICE) ve [`THIRD_PARTY_NOTICES.md`](./THIRD_PARTY_NOTICES.md) dosyalarında korunmaktadır:

1. [0DNANCY/agy-claude-style](https://github.com/0DNANCY/agy-claude-style) (`MIT`)
2. [ATtacK030130/antigrative-dashboard](https://github.com/ATtacK030130/antigrative-dashboard) (`MIT`)
3. [LLYSH-HANNARI/antigravity-Codex-Claude-effort-slider](https://github.com/LLYSH-HANNARI/antigravity-Codex-Claude-effort-slider) (`MIT`)
4. [yiheng8023/antigravity-chinese](https://github.com/yiheng8023/antigravity-chinese) (`MIT`)
5. [Nwflower/dsh-claude-style](https://github.com/Nwflower/dsh-claude-style)
6. [Microqian2th/dsh-codex-effort-slider](https://github.com/Microqian2th/dsh-codex-effort-slider)
7. [mobius/dsh-performance-slider](https://github.com/mobius/dsh-performance-slider)
8. [claudenoshujin/claude-web](https://github.com/claudenoshujin/claude-web)
9. [wp3171216237/dsh-TUI](https://github.com/wp3171216237/dsh-TUI) (`MIT`)

</details>
