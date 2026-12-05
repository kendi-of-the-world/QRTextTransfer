// ==============================
// QR Text Transfer
// 長文分割・Base64対応版（QRTT2）
// ==============================


// ==============================
// HTML要素の取得
// ==============================

// QRコード生成
const textInput = document.getElementById("textInput");
const generateButton = document.getElementById("generateButton");
const clearButton = document.getElementById("clearButton");
const clearTime = document.getElementById("clearTime");
const qrArea = document.getElementById("qrArea");
const timerDisplay = document.getElementById("timer");
const statusDisplay = document.getElementById("status");

// QRコード切り替え
const qrNavigation = document.getElementById("qrNavigation");
const qrCounter = document.getElementById("qrCounter");
const previousQRButton = document.getElementById("previousQRButton");
const nextQRButton = document.getElementById("nextQRButton");

// QRコード読み取り
const startScanButton = document.getElementById("startScanButton");
const stopScanButton = document.getElementById("stopScanButton");
const scannerArea = document.getElementById("scannerArea");
const scanStatus = document.getElementById("scanStatus");
const receivedText = document.getElementById("receivedText");
const copyButton = document.getElementById("copyButton");
const resetReceiveButton = document.getElementById("resetReceiveButton");

// 読み取り進捗
const receiveProgressArea = document.getElementById("receiveProgressArea");
const receiveProgress = document.getElementById("receiveProgress");
const receiveProgressBar = document.getElementById("receiveProgressBar");


// ==============================
// 設定・状態管理
// ==============================

// 1枚のQRコードに入れる文字数
const CHUNK_SIZE = 120;

// QRコード生成側
let qrChunks = [];
let currentQRIndex = 0;
let currentTransferId = "";
let countdownInterval = null;
let remainingSeconds = 0;

// カメラ側
let cameraStream = null;
let animationFrameId = null;
let videoElement = null;
let scanCanvas = null;
let scanContext = null;

// 受信側
let receivingTransferId = null;
let receivingTotal = 0;
let receivedChunks = {};


// ==============================
// UTF-8文字列をBase64に変換
// ==============================

function toBase64Utf8(text) {
    const bytes = new TextEncoder().encode(text);

    let binary = "";

    for (let i = 0; i < bytes.length; i++) {
        binary += String.fromCharCode(bytes[i]);
    }

    return btoa(binary);
}


// ==============================
// Base64をUTF-8文字列に戻す
// ==============================

function fromBase64Utf8(base64) {
    const binary = atob(base64);

    const bytes = new Uint8Array(binary.length);

    for (let i = 0; i < binary.length; i++) {
        bytes[i] = binary.charCodeAt(i);
    }

    return new TextDecoder("utf-8", {
        fatal: true
    }).decode(bytes);
}


// ==============================
// 文字数表示
// ==============================

textInput.addEventListener("input", () => {
    statusDisplay.textContent =
        `入力文字数：${textInput.value.length}文字`;
});


// ==============================
// QRコード生成
// ==============================

generateButton.addEventListener("click", () => {

    const text = textInput.value;

    if (!text.trim()) {
        statusDisplay.textContent = "文章を入力してください。";
        return;
    }

    stopTimer();

    qrChunks = [];
    currentQRIndex = 0;

    try {

        // 今回の転送を識別する番号
        currentTransferId = Date.now().toString(36) +
            Math.random().toString(36).slice(2, 8);

        // 文章を文字単位で分割
        const characters = Array.from(text);

        for (let i = 0; i < characters.length; i += CHUNK_SIZE) {

            qrChunks.push(
                characters.slice(i, i + CHUNK_SIZE).join("")
            );
        }

        // QRコード表示
        showCurrentQR();

        // 自動消去タイマー開始
        remainingSeconds = Number(clearTime.value);

        updateTimerDisplay();

        countdownInterval = setInterval(() => {

            remainingSeconds--;

            updateTimerDisplay();

            if (remainingSeconds <= 0) {

                clearQRCode();

                statusDisplay.textContent =
                    "QRコードを自動消去しました。";
            }

        }, 1000);

        statusDisplay.textContent =
            `${text.length}文字を${qrChunks.length}枚のQRコードに分割しました。`;

    } catch (error) {

        clearQRCode();

        statusDisplay.textContent =
            "QRコードを生成できませんでした。文章の長さを確認してください。";

        console.error(error);
    }
});


// ==============================
// 現在のQRコードを表示
// ==============================

function showCurrentQR() {

    if (qrChunks.length === 0) {
        return;
    }

    qrArea.innerHTML = "";

    const total = qrChunks.length;
    const chunk = qrChunks[currentQRIndex];

    // 文章をUTF-8対応のBase64に変換
    const encodedChunk = toBase64Utf8(chunk);

    // 新しい転送形式 QRTT2
    const qrText =
        `QRTT2|${currentTransferId}|${currentQRIndex}|${total}|${encodedChunk}`;

    new QRCode(qrArea, {
        text: qrText,
        width: 240,
        height: 240,
        colorDark: "#000000",
        colorLight: "#ffffff",
        correctLevel: QRCode.CorrectLevel.M
    });

    if (total > 1) {

        qrNavigation.hidden = false;

        qrCounter.textContent =
            `${currentQRIndex + 1} / ${total} 枚目`;

    } else {

        qrNavigation.hidden = true;
    }

    previousQRButton.disabled = currentQRIndex === 0;
    nextQRButton.disabled = currentQRIndex === total - 1;
}


// ==============================
// 前へ・次へ
// ==============================

previousQRButton.addEventListener("click", () => {

    if (currentQRIndex > 0) {

        currentQRIndex--;

        showCurrentQR();
    }
});


nextQRButton.addEventListener("click", () => {

    if (currentQRIndex < qrChunks.length - 1) {

        currentQRIndex++;

        showCurrentQR();
    }
});


// ==============================
// QRコード自動消去タイマー
// ==============================

function updateTimerDisplay() {

    const minutes = Math.floor(remainingSeconds / 60);
    const seconds = remainingSeconds % 60;

    timerDisplay.textContent =
        `自動消去まで ${minutes}:${String(seconds).padStart(2, "0")}`;
}


function stopTimer() {

    if (countdownInterval !== null) {

        clearInterval(countdownInterval);

        countdownInterval = null;
    }
}


// ==============================
// QRコード消去
// ==============================

function clearQRCode() {

    stopTimer();

    qrChunks = [];
    currentQRIndex = 0;
    currentTransferId = "";

    qrArea.innerHTML =
        '<p class="placeholder">ここにQRコードが表示されます</p>';

    qrNavigation.hidden = true;

    timerDisplay.textContent = "";
}


// 手動消去
clearButton.addEventListener("click", () => {

    clearQRCode();

    statusDisplay.textContent =
        "QRコードを消去しました。";
});


// ==============================
// カメラ起動
// ==============================

startScanButton.addEventListener("click", async () => {

    if (!navigator.mediaDevices ||
        !navigator.mediaDevices.getUserMedia) {

        scanStatus.textContent =
            "HTTPSまたはlocalhostでページを開いてください。";

        return;
    }

    try {

        scanStatus.textContent =
            "カメラを起動しています...";

        cameraStream = await navigator.mediaDevices.getUserMedia({
            video: {
                facingMode: { ideal: "environment" }
            },
            audio: false
        });

        scannerArea.innerHTML = "";

        videoElement = document.createElement("video");

        videoElement.setAttribute("playsinline", "");
        videoElement.muted = true;
        videoElement.autoplay = true;

        videoElement.srcObject = cameraStream;

        scannerArea.appendChild(videoElement);

        scanCanvas = document.createElement("canvas");

        scanContext = scanCanvas.getContext("2d", {
            willReadFrequently: true
        });

        await videoElement.play();

        startScanButton.disabled = true;
        stopScanButton.disabled = false;

        scanStatus.textContent =
            "QRコードをカメラに映してください。";

        scanQRCode();

    } catch (error) {

        stopCamera();

        if (error.name === "NotAllowedError") {

            scanStatus.textContent =
                "カメラの使用が許可されていません。";

        } else if (error.name === "NotFoundError") {

            scanStatus.textContent =
                "カメラが見つかりませんでした。";

        } else {

            scanStatus.textContent =
                "カメラを起動できませんでした。";
        }

        console.error(error);
    }
});


// ==============================
// QRコード読み取り
// ==============================

function scanQRCode() {

    if (!videoElement ||
        videoElement.readyState !== videoElement.HAVE_ENOUGH_DATA) {

        animationFrameId = requestAnimationFrame(scanQRCode);

        return;
    }

    const width = videoElement.videoWidth;
    const height = videoElement.videoHeight;

    if (width === 0 || height === 0) {

        animationFrameId = requestAnimationFrame(scanQRCode);

        return;
    }

    scanCanvas.width = width;
    scanCanvas.height = height;

    scanContext.drawImage(
        videoElement,
        0,
        0,
        width,
        height
    );

    const imageData = scanContext.getImageData(
        0,
        0,
        width,
        height
    );

    const code = jsQR(
        imageData.data,
        imageData.width,
        imageData.height,
        {
            inversionAttempts: "dontInvert"
        }
    );

    if (code) {

        handleScannedData(code.data);

        // 1枚読み取ったらカメラを停止
        // 次のQRコードを読むときは再度起動する
        stopCamera();

        return;
    }

    animationFrameId = requestAnimationFrame(scanQRCode);
}


// ==============================
// 読み取ったデータの判定
// ==============================

function handleScannedData(data) {

    // QRコードから読み取ったデータを整える
    data = data.replace(/^\uFEFF/, "").trim();
    data = data.replace(/^["']|["']$/g, "");

    // 新形式 QRTT2 または旧形式 QRTT1 を判定
    const match = data.match(
        /^QRTT([12])\|([^|]+)\|(\d+)\|(\d+)\|([\s\S]*)$/
    );

    // 複数QRコード形式ではない場合
    if (!match) {

        resetReceiveData();

        receivedText.value = data;

        copyButton.disabled = false;

        receiveProgressArea.hidden = true;

        scanStatus.textContent =
            "QRコードを読み取りました！";

        return;
    }

    const formatVersion = match[1];
    const transferId = match[2];
    const chunkIndex = Number(match[3]);
    const total = Number(match[4]);
    const encodedText = match[5];

    let chunkText;

    // 新形式はBase64から日本語に復元
    if (formatVersion === "2") {

        try {

            chunkText = fromBase64Utf8(encodedText);

        } catch (error) {

            scanStatus.textContent =
                "文章の復元に失敗しました。QRコードをもう一度読み取ってください。";

            console.error(error);

            return;
        }

    } else {

        // 旧形式 QRTT1 はそのまま受け取る
        chunkText = encodedText;
    }

    // データの基本チェック
    if (
        !Number.isInteger(chunkIndex) ||
        !Number.isInteger(total) ||
        total < 1 ||
        chunkIndex < 0 ||
        chunkIndex >= total
    ) {

        scanStatus.textContent =
            "QRコードの情報が正しくありません。";

        return;
    }

    // 別の文章のQRコードに切り替わった場合
    if (receivingTransferId !== transferId) {

        resetReceiveData();

        receivingTransferId = transferId;
        receivingTotal = total;

        scanStatus.textContent =
            "新しい文章の受信を開始しました。";
    }

    // 枚数が一致するか確認
    if (receivingTotal !== total) {

        scanStatus.textContent =
            "QRコードの枚数情報が一致しません。";

        return;
    }

    // 重複登録を防止
    if (receivedChunks[chunkIndex] !== undefined) {

        scanStatus.textContent =
            `${chunkIndex + 1}枚目は読み取り済みです。`;

        return;
    }

    // データを保存
    receivedChunks[chunkIndex] = chunkText;

    updateReceiveProgress();

    const receivedCount =
        Object.keys(receivedChunks).length;

    if (receivedCount === receivingTotal) {

        // 全部そろったら順番に結合
        let completeText = "";

        for (let i = 0; i < receivingTotal; i++) {

            completeText += receivedChunks[i];
        }

        receivedText.value = completeText;

        copyButton.disabled = false;

        scanStatus.textContent =
            "すべてのQRコードを受信しました！文章を復元しました。";

    } else {

        scanStatus.textContent =
            `${chunkIndex + 1}枚目を受信しました。次のQRコードを読み取ってください。`;
    }
}


// ==============================
// 読み取り進捗の更新
// ==============================

function updateReceiveProgress() {

    const receivedCount =
        Object.keys(receivedChunks).length;

    const total = receivingTotal;

    const percentage =
        Math.round((receivedCount / total) * 100);

    receiveProgressArea.hidden = false;

    receiveProgress.textContent =
        `${receivedCount} / ${total} 枚 読み取り済み`;

    receiveProgressBar.style.width =
        `${percentage}%`;
}


// ==============================
// 受信データの初期化
// ==============================

function resetReceiveData() {

    receivingTransferId = null;
    receivingTotal = 0;
    receivedChunks = {};

    receivedText.value = "";

    copyButton.disabled = true;

    receiveProgressArea.hidden = true;

    receiveProgress.textContent = "";

    receiveProgressBar.style.width = "0%";
}


// 読み取り内容を消去
resetReceiveButton.addEventListener("click", () => {

    resetReceiveData();

    scanStatus.textContent =
        "読み取り内容を消去しました。";
});


// ==============================
// カメラ停止
// ==============================

function stopCamera() {

    if (animationFrameId !== null) {

        cancelAnimationFrame(animationFrameId);

        animationFrameId = null;
    }

    if (cameraStream) {

        cameraStream.getTracks().forEach(track => {
            track.stop();
        });

        cameraStream = null;
    }

    if (videoElement) {

        videoElement.pause();

        videoElement.srcObject = null;

        videoElement = null;
    }

    startScanButton.disabled = false;

    stopScanButton.disabled = true;
}


// 手動停止ボタン
stopScanButton.addEventListener("click", () => {

    stopCamera();

    scannerArea.innerHTML =
        '<p class="placeholder">カメラを起動すると、ここに映像が表示されます</p>';

    scanStatus.textContent =
        "カメラを停止しました。";
});


// ==============================
// テキストコピー
// ==============================

copyButton.addEventListener("click", async () => {

    const text = receivedText.value;

    if (!text) {

        scanStatus.textContent =
            "コピーする文章がありません。";

        return;
    }

    try {

        await navigator.clipboard.writeText(text);

        scanStatus.textContent =
            "テキストをコピーしました！";

    } catch (error) {

        receivedText.focus();

        receivedText.select();

        const copied = document.execCommand("copy");

        if (copied) {

            scanStatus.textContent =
                "テキストをコピーしました！";

        } else {

            scanStatus.textContent =
                "コピーできませんでした。文章を選択してコピーしてください。";
        }
    }
});