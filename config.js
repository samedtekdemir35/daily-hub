// Ekranda görünen kartlar, sırasıyla. Yeni kart = buraya bir satır (+ gerekirse cards.js'te yeni bir "type").
// Tüm kaynaklar ücretsiz ve anahtarsız: Open-Meteo, ESPN public JSON, Frankfurter (ECB), gold-api.com.
export const CONFIG = {
  cards: [
    {
      type: 'weather',
      title: 'Hava durumu',
      icon: '🌤️',
      accent: ['#38bdf8', '#6366f1'],   // kartın renk geçişi
      cities: [
        { name: 'Freiburg', lat: 47.999, lon: 7.842 },
        { name: 'Ilgın', lat: 38.279, lon: 31.914 },
        { name: 'Konya', lat: 37.875, lon: 32.493 },
      ],
    },
    {
      type: 'nbaPlayer',
      title: 'Alperen Şengün',
      subtitle: 'Houston Rockets',
      icon: '🏀',
      accent: ['#ce1141', '#f97316'],
      team: 'hou',          // ESPN takım kısaltması
      player: 'sengun',      // oyuncu adında aranacak parça (aksansız, küçük harf)
    },
    {
      type: 'soccerTeam',
      title: 'Galatasaray',
      icon: '🦁',
      accent: ['#a90432', '#fdb912'],
      teamId: '432',         // ESPN takım id
    },
    {
      type: 'soccerPlayer',
      title: 'Arda Güler',
      subtitle: 'Real Madrid',
      icon: '⚽',
      accent: ['#7c3aed', '#febe10'],
      teamId: '86',
      athleteId: '310452',
      // Maç puanı ücretsiz/anahtarsız bir API'de yok; puanlar Sofascore'da, dokununca açılır
      links: [{ label: 'Maç puanları · Sofascore', url: 'https://www.sofascore.com/football/player/arda-guler/1091116' }],
    },
    {
      type: 'currency',
      title: 'Döviz & altın',
      icon: '💱',
      accent: ['#d4a017', '#16a34a'],
    },
  ],

  // ESPN turnuva adlarının Türkçesi (yoksa olduğu gibi gösterilir)
  competitions: {
    'Turkish Super Lig': 'Süper Lig',
    'Turkish Cup': 'Türkiye Kupası',
    'Turkish Super Cup': 'Süper Kupa',
    'UEFA Champions League': 'Şampiyonlar Ligi',
    'UEFA Europa League': 'Avrupa Ligi',
    'UEFA Conference League': 'Konferans Ligi',
    'Spanish LALIGA': 'La Liga',
    'LALIGA': 'La Liga',
    'Spanish Copa del Rey': 'İspanya Kralı Kupası',
    'Copa del Rey': 'İspanya Kralı Kupası',
    'Spanish Supercopa': 'İspanya Süper Kupası',
    'Club Friendly': 'Hazırlık maçı',
    'FIFA Club World Cup': 'Kulüpler Dünya Kupası',
    'Southwest Division': 'Güneybatı',
    'Western Conference': 'Batı',
  },
};
