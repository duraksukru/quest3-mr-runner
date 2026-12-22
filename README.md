# Parmak Koşusu MR (Meta Quest 3)

Meta Quest 3 karma gerçeklik (MR) gözlüğünde **sağ elin iki parmağı (işaret + orta)** ile masada yürür gibi koşabileceğin, **WebXR + Three.js** tabanlı low-poly 3 şeritli koşu oyunu.

## Özellikler
- **İki Parmak Yürüyüş Takibi (`hand-tracking`)**: Sağ elin işaret ve orta parmağını masada dönüşümlü yürütür gibi hareket ettirerek hızlan.
- **Şerit Değiştirme & Zıplama**: Elini sağa/sola kaydırarak 3 şerit arasında geçiş yap, iki parmağını yukarı kaldırarak engellerin üstünden zıpla.
- **İki MR Modu**:
  - *Masaüstü Diorama*: Cadde masanın üzerinde minyatür bir dünya olarak durur.
  - *Tam Boy Sokak*: Binalar sağında ve solunda yükselirken sağ elin passthrough içinde görünmeye devam eder.
- **Performans Odaklı Low-Poly Şehir**: Ortak materyaller, düz gölgeleme ve geri dönüştürülen (pooled) yol parçaları.
- **Masaüstü Önizleme**: Quest 3 olmadan da `E` / `R` tuşları (veya sağ alttaki sanal ped), `←` / `→` ve `Boşluk` ile test edilebilir.

## Meta Quest 3'te Çalıştırma
1. Bu depoda **Settings → Pages** bölümünden **Branch: `main` / `(root)`** seçerek GitHub Pages'i aç.
2. Oluşan **`https://<kullanici>.github.io/quest3-mr-runner/`** linkini **Meta Quest Browser** içinde aç.
3. Gözlükte `Ayarlar → Hareket Takibi → El ve Gövde Takibi` açık olsun.
4. **"Karma Gerçekliği Başlat (Quest 3)"** butonuna basıp izinleri onayla ve sağ elini masaya koy.

## Yerel Çalıştırma
```bash
python3 -m http.server 8080
```
Tarayıcıda `http://localhost:8080` adresini aç.
