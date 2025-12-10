const firebaseConfig = {
    apiKey: "AIzaSyCFVsxyJDwZcjJLaDKXS0Kh7OWCaavY3zU",
    authDomain: "massage-4435e.firebaseapp.com",
    projectId: "massage-4435e",
    storageBucket: "massage-4435e.firebasestorage.app",
    messagingSenderId: "133747854388",
    appId: "1:133747854388:web:2955d243ab49eeaa5b4e61"
};

// V8 兼容寫法：初始化 Firebase
firebase.initializeApp(firebaseConfig);
const db = firebase.firestore(); // 取得 Firestore 實例
const collection = db.collection('vouchers'); // 定義使用的集合名稱

const remainingCountEl = document.getElementById('remaining-count');
const messageEl = document.getElementById('message');
const logTableBody = document.querySelector('#log-table tbody');

// 顯示提示訊息
function displayMessage(text, isError = false) {
    messageEl.textContent = text;
    messageEl.style.backgroundColor = isError ? '#fdd' : '#dfd';
    messageEl.style.color = isError ? 'red' : 'green';
    setTimeout(() => messageEl.textContent = '', 5000);
}

// 取得目前的餘額 (從 Firestore 讀取所有交易)
async function getVoucherBalance() {
    // 使用 get() 獲取所有文件，並按時間戳排序
    const snapshot = await collection.orderBy('timestamp', 'asc').get(); 
    let totalIn = 0;
    let totalOut = 0;
    const transactions = [];

    snapshot.docs.forEach(doc => {
        const data = doc.data();
        if (data.type === 'add') {
            totalIn += data.quantity;
        } else if (data.type === 'redeem') {
            totalOut += data.quantity;
        }
        transactions.push(data);
    });

    const remaining = totalIn - totalOut;
    remainingCountEl.textContent = remaining;
    
    // 渲染歷史紀錄
    renderLogTable(transactions);
    return remaining;
}

// 渲染交易紀錄表格
function renderLogTable(transactions) {
    logTableBody.innerHTML = '';
    transactions.reverse().forEach(t => { // 最新紀錄顯示在上方
        const row = logTableBody.insertRow();
        row.insertCell().textContent = t.date;
        row.insertCell().textContent = t.type === 'add' ? '取得 (入庫)' : '核銷 (使用)';
        // 確保 quantity 是數字，用 t.quantity 顯示
        row.insertCell().textContent = t.quantity || 0; 
        row.insertCell().textContent = t.type === 'add' ? t.reason : t.note;
    });
}

// 取得入庫 (新增)
async function addVouchers() {
    const date = document.getElementById('add-date').value;
    const qty = parseInt(document.getElementById('add-qty').value);
    // 確保 amount 欄位的值是數字，如果為空則為 0
    const amount = document.getElementById('add-amount').value || 0; 
    const reason = document.getElementById('add-reason').value;

    if (!date || !qty || !reason) {
        return displayMessage("請填寫所有必填欄位！", true);
    }
    
    try {
        await collection.add({
            type: 'add',
            date: date,
            quantity: qty,
            amount: parseInt(amount), // 確保金額是數字
            reason: reason,
            timestamp: firebase.firestore.FieldValue.serverTimestamp() // 使用 Firebase 的時間戳
        });
        displayMessage(`✅ 已成功新增 ${qty} 張按摩卷！`);
        // 清空表單並刷新數據
        document.getElementById('add-qty').value = '';
        document.getElementById('add-amount').value = '';
        document.getElementById('add-reason').value = '';
        getVoucherBalance();
    } catch (e) {
        // 捕獲並顯示 Firebase 錯誤
        console.error("新增失敗:", e);
        displayMessage("新增失敗：" + e.message, true);
    }
}

// 核銷使用
async function redeemVouchers() {
    const date = document.getElementById('redeem-date').value;
    const qty = parseInt(document.getElementById('redeem-qty').value);
    const note = document.getElementById('redeem-note').value;
    
    if (!date || !qty || !note) {
        return displayMessage("請填寫所有必填欄位！", true);
    }

    try {
        const remaining = await getVoucherBalance();

        if (qty > remaining) {
            return displayMessage(`❌ 核銷失敗！剩餘張數不足 (目前剩 ${remaining} 張)`, true);
        }

        await collection.add({
            type: 'redeem',
            date: date,
            quantity: qty,
            note: note,
            timestamp: firebase.firestore.FieldValue.serverTimestamp()
        });
        displayMessage(`✅ 已核銷 ${qty} 張，剩餘 ${remaining - qty} 張！`);
        // 清空表單並刷新數據
        document.getElementById('redeem-qty').value = '';
        document.getElementById('redeem-note').value = '';
        getVoucherBalance();
        
    } catch (e) {
        // 捕獲並顯示 Firebase 錯誤
        console.error("核銷失敗:", e);
        displayMessage("核銷失敗：" + e.message, true);
    }
}

// 標籤切換邏輯
function showForm(formId) {
    document.querySelectorAll('.form-container').forEach(form => {
        form.classList.add('hidden');
    });
    document.getElementById(formId).classList.remove('hidden');

    document.querySelectorAll('.tab-btn').forEach(btn => {
        btn.classList.remove('active');
    });
    document.querySelector(`.tab-btn[onclick="showForm('${formId}')"]`).classList.add('active');
}

// 啟動應用程式
document.addEventListener('DOMContentLoaded', () => {
    // 預設日期設為今天
    const today = new Date().toISOString().split('T')[0];
    const addDateEl = document.getElementById('add-date');
    const redeemDateEl = document.getElementById('redeem-date');

    if (addDateEl) addDateEl.value = today;
    if (redeemDateEl) redeemDateEl.value = today;
    
    // 初始化時，強制執行一次餘額獲取和介面載入
    getVoucherBalance(); 

    // 預設顯示核銷頁面 (因為您提到剛開始只看到核銷畫面，這裡確保邏輯正確)
    showForm('redeem-form');
});
