// 1. إعداد قاعدة البيانات (IndexedDB) لحفظ البيانات بشكل دائم في المتصفح
let db;
const request = indexedDB.open("BasiraDB", 1);

request.onupgradeneeded = e => {
    db = e.target.result;
    if (!db.objectStoreNames.contains("content")) {
        db.createObjectStore("content", { keyPath: "id", autoIncrement: true });
    }
};

request.onsuccess = e => {
    db = e.target.result;
    loadContentFromDB(); // تحميل المحتوى المحفوظ فور فتح الصفحة
};

request.onerror = e => {
    console.error("خطأ في قاعدة البيانات:", e.target.errorCode);
};

// 2. وظيفة التنقل بين الأقسام (Home, Podcast, Files, Videos)
function showSection(id) {
    document.querySelectorAll('.content-section').forEach(s => s.style.display = 'none');
    const targetSection = document.getElementById(id);
    if (targetSection) targetSection.style.display = 'block';

    document.querySelectorAll('.nav-link').forEach(l => l.classList.remove('active'));
    if (event && event.currentTarget) {
        event.currentTarget.classList.add('active');
    }
}

// 3. التحكم في النافذة المنبثقة (Modal)
function toggleModal() {
    const m = document.getElementById('uploadModal');
    m.style.display = (m.style.display === 'block') ? 'none' : 'block';
}

// 4. تغيير واجهة الإدخال بناءً على نوع المحتوى المختار
function handleUI() {
    const type = document.getElementById('type').value;
    const fileArea = document.getElementById('fileArea');
    const urlArea = document.getElementById('urlArea');

    if (type === 'youtube' || type === 'link') {
        fileArea.style.display = 'none';
        urlArea.style.display = 'block';
    } else {
        fileArea.style.display = 'block';
        urlArea.style.display = 'none';
    }
}

// 5. استخراج معرف اليوتيوب (Video ID) بشكل دقيق
function getYoutubeID(url) {
    const regExp = /^.*(youtu.be\/|v\/|u\/\w\/|embed\/|watch\?v=|\&v=)([^#\&\?]*).*/;
    const match = url.match(regExp);
    return (match && match[2].length === 11) ? match[2] : null;
}

// 6. معالجة نموذج الإرسال وحفظ البيانات
document.getElementById('uploadForm').onsubmit = function(e) {
    e.preventDefault();
    const title = document.getElementById('title').value;
    const type = document.getElementById('type').value;
    const file = document.getElementById('fileInput').files[0];
    const url = document.getElementById('urlInput').value;

    if (file && (type === 'video' || type === 'audio' || type === 'file')) {
        const reader = new FileReader();
        reader.readAsDataURL(file);
        reader.onload = () => {
            saveToDB({ title, type, data: reader.result, date: new Date().toLocaleDateString() });
        };
    } else {
        saveToDB({ title, type, url, date: new Date().toLocaleDateString() });
    }
};

// 7. حفظ الكائن في IndexedDB (تم حذف ميزة النطق من هنا)
function saveToDB(item) {
    const tx = db.transaction("content", "readwrite");
    const store = tx.objectStore("content");
    const addRequest = store.add(item);
    
    addRequest.onsuccess = (e) => {
        item.id = e.target.result;
        renderCard(item);
        toggleModal();
        document.getElementById('uploadForm').reset();
        handleUI();
    };
}

// 8. عرض الكارت في الواجهة
function renderCard(item) {
    let actionHTML = "";
    
    if (item.type === 'youtube') {
        const videoId = getYoutubeID(item.url);
        if (videoId) {
            actionHTML = `<iframe src="https://www.youtube.com/embed/${videoId}?rel=0" frameborder="0" allowfullscreen height="180"></iframe>`;
        } else {
            actionHTML = `<p style="color:red; padding:10px;">رابط يوتيوب غير صالح</p>`;
        }
    } else if (item.type === 'video') {
        actionHTML = `<video src="${item.data}" controls style="max-height:200px;"></video>`;
    } else if (item.type === 'audio') {
        actionHTML = `<audio src="${item.data}" controls style="width:100%; margin-top:10px;"></audio>`;
    } else {
        actionHTML = `<a href="${item.data || item.url}" target="_blank" class="add-btn" style="display:block; text-align:center; text-decoration:none; margin-top:10px;">فتح / تحميل</a>`;
    }

    const cardHTML = `
        <div class="glass-card" id="card-${item.id}">
            <button class="delete-btn" onclick="deleteItem(${item.id})" title="حذف المحتوى"><i class="fas fa-trash"></i></button>
            <h4 style="margin:0; color:#1a237e;">${item.title}</h4>
            <small style="color:gray;">بتاريخ: ${item.date || 'غير محدد'}</small>
            ${actionHTML}
        </div>
    `;

    document.getElementById('mainGrid').insertAdjacentHTML('afterbegin', cardHTML);
    
    if (item.type === 'audio') {
        document.getElementById('podcastGrid').insertAdjacentHTML('afterbegin', cardHTML);
    } else if (item.type === 'video' || item.type === 'youtube') {
        document.getElementById('videoGrid').insertAdjacentHTML('afterbegin', cardHTML);
    } else if (item.type === 'file') {
        document.getElementById('filesGrid').insertAdjacentHTML('afterbegin', cardHTML);
    }
}

// 9. حذف المحتوى
function deleteItem(id) {
    if (confirm("هل أنت متأكد من رغبتك في حذف هذا المرجع؟")) {
        const tx = db.transaction("content", "readwrite");
        tx.objectStore("content").delete(id);
        tx.oncomplete = () => {
            document.querySelectorAll(`#card-${id}`).forEach(el => el.remove());
        };
    }
}

// 10. تحميل البيانات عند البداية
function loadContentFromDB() {
    const store = db.transaction("content").objectStore("content");
    store.getAll().onsuccess = e => {
        const results = e.target.result;
        document.getElementById('mainGrid').innerHTML = "";
        document.getElementById('podcastGrid').innerHTML = "";
        document.getElementById('videoGrid').innerHTML = "";
        document.getElementById('filesGrid').innerHTML = "";
        
        results.forEach(item => renderCard(item));
    };
}