const firebaseConfig = {
    apiKey: "AIzaSyCFVsxyJDwZcjJLaDKXS0Kh7OWCaavY3zU",
    authDomain: "massage-4435e.firebaseapp.com",
    projectId: "massage-4435e",
    storageBucket: "massage-4435e.firebasestorage.app",
    messagingSenderId: "133747854388",
    appId: "1:133747854388:web:2955d243ab49eeaa5b4e61"
};

// 初始化 Firebase
firebase.initializeApp(firebaseConfig);
const db = firebase.firestore();
const collection = db.collection('vouchers');

const massageRemainingEl = document.getElementById('massage-remaining');
const beautyRemainingEl = document.getElementById('beauty-remaining');
const messageEl = document.getElementById('message');
const logTableBody = document.querySelector('#log-table tbody');

// 輔助函式：取得券種中文名稱
function getVoucherLabel(type) {
    return type === 'beauty' ? '美容券' : '按摩券';
}

// 顯示提示訊息
function displayMessage(text, isError = false) {
    messageEl.textContent = text;
    messageEl.style.backgroundColor = isError ? '#fdd' : '#dfd';
    messageEl.style.color = isError ? 'red' : 'green';
    setTimeout(() => messageEl.textContent = '', 5000);
}

// 取得目前的雙券種餘額
async function getVoucherBalance() {
    const snapshot = await collection.orderBy('timestamp', 'asc').get(); 
    let massageIn = 0, massageOut = 0;
    let beautyIn = 0, beautyOut = 0;
    const transactions = [];

    snapshot.docs.forEach(doc => {
        const data = doc.data();
        // 向下相容：如果舊資料沒有 voucherType 欄位，預設視為 'massage' (按摩券)
        const vType = data.voucherType || 'massage';
        const qty = Number(data.quantity) || 0;

        if (vType === 'massage') {
            if (data.type === 'add') massageIn += qty;
            else if (data.type === 'redeem') massageOut += qty;
        } else if (vType === 'beauty') {
            if (data.type === 'add') beautyIn += qty;
            else if (data.type === 'redeem') beautyOut += qty;
        }

        // 將整理後的券種存入陣列供表格渲染
        transactions.push({ ...data, voucherType: vType });
    });

    const balances = {
        massage: massageIn - massageOut,
        beauty: beautyIn - beautyOut
    };

    massageRemainingEl.textContent = balances.massage;
    beautyRemainingEl.textContent = balances.beauty;
    
    renderLogTable(transactions);
    return balances;
}

// 渲染交易紀錄表格
function renderLogTable(transactions) {
    logTableBody.innerHTML = '';
    transactions.reverse().forEach(t => {
        const row = logTableBody.insertRow();
        
        // 1. 日期
        row.insertCell().textContent = t.date;
        
        // 2. 券種 (加上顏色標籤)
        const typeCell = row.insertCell();
        const badge = document.createElement('span');
        badge.className = t.voucherType === 'beauty' ? 'badge badge-beauty' : 'badge badge-massage';
        badge.textContent = getVoucherLabel(t.voucherType);
        typeCell.appendChild(badge);

        // 3. 交易類型
        row.insertCell().textContent = t.type === 'add' ? '取得' : '核銷';
        
        // 4. 張數
        row.insertCell().textContent = t.quantity || 0; 
        
        // 5. 備註/原因
        row.insertCell().textContent = t.type === 'add' ? t.reason : t.note;
    });
}

// 取得入庫 (新增)
async function addVouchers() {
    const voucherType = document.getElementById('add-voucher-type').value;
    const date = document.getElementById('add-date').value;
    const qty = parseInt(document.getElementById('add-qty').value);
    const amount = document.getElementById('add-amount').value || 0; 
    const reason = document.getElementById('add-reason').value;

    if (!date || !qty || !reason) {
        return displayMessage("請填寫所有必填欄位！", true);
    }
    
    try {
        await collection.add({
            voucherType: voucherType,
            type: 'add',
            date: date,
            quantity: qty,
            amount: parseInt(amount),
            reason: reason,
            timestamp: firebase.firestore.FieldValue.serverTimestamp()
        });
        displayMessage(`✅ 已成功新增 ${qty} 張【${getVoucherLabel(voucherType)}】！`);
        
        document.getElementById('add-qty').value = '';
        document.getElementById('add-amount').value = '';
        document.getElementById('add-reason').value = '';
        getVoucherBalance();
    } catch (e) {
        console.error("新增失敗:", e);
        displayMessage("新增失敗：" + e.message, true);
    }
}

// 核銷使用
async function redeemVouchers() {
    const voucherType = document.getElementById('redeem-voucher-type').value;
    const date = document.getElementById('redeem-date').value;
    const qty = parseInt(document.getElementById('redeem-qty').value);
    const note = document.getElementById('redeem-note').value;
    
    if (!date || !qty || !note) {
        return displayMessage("請填寫所有必填欄位！", true);
    }

    try {
        const balances = await getVoucherBalance();
        const currentRemaining = balances[voucherType];
        const label = getVoucherLabel(voucherType);

        if (qty > currentRemaining) {
            return displayMessage(`❌ 核銷失敗！【${label}】剩餘張數不足 (目前剩 ${currentRemaining} 張)`, true);
        }

        await collection.add({
            voucherType: voucherType,
            type: 'redeem',
            date: date,
            quantity: qty,
            note: note,
            timestamp: firebase.firestore.FieldValue.serverTimestamp()
        });
        displayMessage(`✅ 已核銷 ${qty} 張【${label}】，剩餘 ${currentRemaining - qty} 張！`);
        
        document.getElementById('redeem-qty').value = '';
        document.getElementById('redeem-note').value = '';
        getVoucherBalance();
        
    } catch (e) {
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
    const today = new Date().toISOString().split('T')[0];
    const addDateEl = document.getElementById('add-date');
    const redeemDateEl = document.getElementById('redeem-date');

    if (addDateEl) addDateEl.value = today;
    if (redeemDateEl) redeemDateEl.value = today;
    
    getVoucherBalance(); 
    showForm('redeem-form');
});
