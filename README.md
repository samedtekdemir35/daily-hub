# Günlük (daily-hub)

iPhone ana ekranına eklenen kişisel PWA: her gün bakılan şeyler tek ekranda. Bildirim yok, uygulama açılınca (ve öne gelince) veri yenilenir; aşağı çek veya ⟳.

Kartlar `config.js` içinde. Yeni kart: `config.js`'e bir satır, yeni tipse `cards.js`'teki `CARD_TYPES`'a bir fonksiyon (HTML döndürür).

## Kaynaklar (hepsi ücretsiz, anahtarsız, tarayıcıdan CORS ile)

| Kart | Kaynak |
|---|---|
| Hava | Open-Meteo `api.open-meteo.com/v1/forecast` |
| Şengün / Galatasaray / Arda | ESPN public JSON, **`site.web.api.espn.com`** (`site.api.espn.com` tarayıcıdan 403 veriyor) |
| EUR/TRY, USD/TRY | Frankfurter `api.frankfurter.dev` (ECB referans kuru, iş günü bir kez) |
| Gram altın | `api.gold-api.com/price/XAU` (ons, USD) × USD/TRY ÷ 31.1035 |

Arda'nın dakikası ESPN'de yok; oyuna giriş/çıkış dakikasından yaklaşık (`~`) hesaplanır, uzatmalar hariç.

## Yerel çalıştırma

```
node dev-server.mjs    # http://localhost:8792/
```

## Yayın

GitHub Pages, `main` dalı kökü. Kabuk dosyaları değişince `sw.js` içindeki `CACHE` sürümünü artır.
