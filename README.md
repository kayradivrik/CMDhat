# CMD Chat | Interactive Windows OS Experience

Bu proje, modern web teknolojileri (React, Socket.io, Framer Motion) kullanılarak geliştirilmiş, etkileşimli bir **Windows İşletim Sistemi Simülasyonu** ve **Komut Satırı Chat** uygulamasıdır.

## 🚀 Özellikler

-   **Windows Boot Ekranı**: Gerçekçi yükleme animasyonu.
-   **Draggable & Resizable CMD**: Pencereyi istediğiniz gibi taşıyın ve büyütün.
-   **Real-time Chat**: Socket.io altyapısı ile anlık mesajlaşma.
-   **Canlı Bildirimler**: 
    -   Yazıyor... göstergesi.
    -   Okunmamış mesaj badge'i (küçültülmüş pencerelerde).
    -   Sesli bildirimler.
-   **Masaüstü Deneyimi**:
    -   Sağ tık menüsü (Context Menu).
    -   Duvar kağıdı değiştirme.
    -   Kullanıcı adı (Nickname) değiştirme.
    -   Arayüzde canlı saat ve kullanıcı badge'i.

## 🛠️ Kurulum ve Deployment

Bu proje iki ana parçadan oluşmaktadır: **Frontend** (Arayüz) ve **Server** (Socket.io sunucusu).

### 1. Frontend (Vercel Deployment)

Frontend kısmını Vercel'e yüklemek için:
1.  GitHub reposunu Vercel'e bağlayın.
2.  `Environment Variables` kısmına sunucu adresinizi ekleyin:
    -   Key: `VITE_SOCKET_URL`
    -   Value: `https://senin-backend-adresin.onrender.com` (veya sunucuyu nereye kurduysanız)

### 2. Backend (Render / Railway Deployment)

Socket.io sunucusu sürekli bir bağlantı gerektirdiği için Vercel'in standart Serverless yapısında çalışmaz.
1.  `server/` klasörünü **Render.com** veya **Railway.app** gibi bir platforma yükleyin.
2.  Sunucunun size verdiği URL'i yukarıdaki `VITE_SOCKET_URL` kısmında kullanın.

### Yerel Çalıştırma

**Terminal 1 (Frontend):**
```bash
npm install
npm run dev
```

**Terminal 2 (Server):**
```bash
cd server
npm install
npm start
```

## 📜 Lisans

Bu proje bir portfolyo çalışmasıdır. İzinsiz kopyalanıp satılması yasaktır, ancak geliştirme fikirleri için kullanılabilir.
