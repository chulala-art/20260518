let video;
let hands;
let predictions = [];

// 遊戲狀態控制
let gameState = 'PLAYING'; 
let wins = 0; let losses = 0; let ties = 0;
let playerChoice = ""; let computerChoice = ""; let gameResultText = "";
let stateTimer = 0;
let particles = [];
let choiceCooldown = 0; 

function setup() {
  // 使用全螢幕畫布
  createCanvas(windowWidth, windowHeight);
  
  // 初始化視訊鏡頭，並設定與視窗同大
  video = createCapture(VIDEO);
  video.size(windowWidth, windowHeight);
  video.hide(); // 隱藏原生 HTML 視訊元件

  // === 💡 1. 初始化 MediaPipe Hands 模型 ===
  hands = new Hands({
    locateFile: (file) => `https://cdn.jsdelivr.net/npm/@mediapipe/hands/${file}`
  });

  // 設定模型選項
  hands.setOptions({
    maxNumHands: 1,            // 同時偵測最大手數量
    modelComplexity: 1,        // 模型複雜度 (0 或 1)
    minDetectionConfidence: 0.7,// 最小偵測信賴度
    minTrackingConfidence: 0.5   // 最小追蹤信賴度
  });

  // 註冊當取得偵測結果時的 callback 函式
  hands.onResults(onHandsResults);

  // === 💡 2. 啟動攝影機並持續傳送影像給 MediaPipe ===
  const camera = new Camera(video.elt, {
    onFrame: async () => {
      await hands.send({ image: video.elt });
    },
    width: windowWidth,
    height: windowHeight
  });
  camera.start();
}

// 當視窗大小改變時，自動調整畫布
function windowResized() {
  resizeCanvas(windowWidth, windowHeight);
  video.size(windowWidth, windowHeight);
}

function draw() {
  // --- 繪製視訊背景 (水平翻轉/鏡像) ---
  translate(width, 0);
  scale(-1, 1);
  image(video, 0, 0, width, height);
  resetMatrix(); // 恢復座標系，準備畫 UI 與骨架

  // === 💡 3. 重點：如果偵測到手，就在畫面上繪製骨架 ===
  if (predictions && predictions.length > 0) {
    drawHandSkeleton(predictions[0]); // 呼叫繪製函式
  }

  // --- 遊戲邏輯與 UI 繪製 (保持第一版全螢幕邏輯) ---
  if (choiceCooldown > 0) choiceCooldown--;

  if (gameState === 'PLAYING') drawPlayingState();
  else if (gameState === 'RESULT') drawResultState();
  else if (gameState === 'MENU') drawMenuState();

  drawBottomBar(); // 底部固定裝飾條
}

// === 💡 4. Callback 函式：接收偵測結果 ===
function onHandsResults(results) {
  // 將 MediaPipe 回傳的座標資料存入 predictions 變數
  predictions = results.multiHandLandmarks;
  
  // 如果在遊戲狀態，則進行手勢辨識與勝負判定
  if (predictions && predictions.length > 0 && choiceCooldown === 0) {
    let landmarks = predictions[0];
    let isLeftHand = results.multiHandedness[0].label === "Left"; // 注意：鏡像下左右會相反

    if (gameState === 'PLAYING') {
      let choice = evaluateRPS(landmarks);
      if (choice !== "Unknown") {
        playerChoice = choice;
        playGame(playerChoice);
      }
    } else if (gameState === 'MENU') {
      let thumbUp = checkThumbUp(landmarks);
      if (thumbUp) {
        choiceCooldown = 45; // 設置冷卻防止連點
        if (isLeftHand) gameState = 'PLAYING'; // 繼續
        else { wins = 0; losses = 0; ties = 0; gameState = 'PLAYING'; } // 結束
      }
    }
  }
}

// === 💡 5. 重點：繪製手部骨架與關鍵點 ===
function drawHandSkeleton(landmarks) {
  // 設置骨架線條樣式 (亮綠色)
  stroke(0, 255, 100); 
  strokeWeight(2.5);
  noFill();

  // MediaPipe Hand 關鍵點連線順序
  const connections = [
    [0, 1, 2, 3, 4],    // 大拇指
    [0, 5, 6, 7, 8],    // 食指
    [9, 10, 11, 12],    // 中指
    [13, 14, 15, 16],   // 無名指
    [17, 18, 19, 20],   // 小指
    [5, 9, 13, 17],     // 掌心連線
    [0, 17]             // 手腕連到小指根部
  ];

  // 繪製骨架連線
  for (let path of connections) {
    beginShape();
    for (let i of path) {
      // Landmarks 的座標是 0~1 的比例，需要乘上畫布寬高
      let x = landmarks[i].x * width;
      let y = landmarks[i].y * height;
      vertex(x, y);
    }
    endShape();
  }

  // 繪製 21 個關鍵點
  noStroke();
  fill(0, 255, 100); // 實心綠色點
  for (let i = 0; i < landmarks.length; i++) {
    let x = landmarks[i].x * width;
    let y = landmarks[i].y * height;
    ellipse(x, y, 6, 6); // 關鍵點圓圈
  }
}

// --- 手勢辨識與遊戲邏輯 (與全螢幕版相同) ---
function evaluateRPS(lm) {
  // 利用關鍵點 Y 軸相對位置判斷手指是否伸直
  let indexIsOpen = lm[8].y < lm[6].y;
  let middleIsOpen = lm[12].y < lm[10].y;
  let ringIsOpen = lm[16].y < lm[14].y;
  let pinkyIsOpen = lm[20].y < lm[18].y;

  if (indexIsOpen && middleIsOpen && !ringIsOpen && !pinkyIsOpen) return "剪刀";
  if (indexIsOpen && middleIsOpen && ringIsOpen && pinkyIsOpen) return "布";
  if (!indexIsOpen && !middleIsOpen && !ringIsOpen && !pinkyIsOpen) return "石頭";
  return "Unknown";
}

function checkThumbUp(lm) {
  return lm[4].y < lm[2].y && lm[8].y > lm[6].y && lm[12].y > lm[10].y;
}

function playGame(player) {
  let choices = ["石頭", "布", "剪刀"];
  computerChoice = random(choices);
  
  if (player === computerChoice) { gameResultText = "平手！"; ties++; }
  else if ((player === "石頭" && computerChoice === "剪刀") || (player === "布" && computerChoice === "石頭") || (player === "剪刀" && computerChoice === "布")) {
    gameResultText = "恭喜你贏了！"; wins++;
    for(let i=0; i<60; i++) particles.push(new Particle(width/2, height/2)); // 特效粒子
  } else { gameResultText = "你輸了！"; losses++; }
  
  gameState = 'RESULT';
  stateTimer = millis(); 
}

// --- UI 繪製函式群 ---
function drawPlayingState() {
  fill(255); textSize(24); textAlign(CENTER, CENTER);
  text("請舉起手勢出拳 (✊石頭 🖐️布 ✌️剪刀)", width / 2, height * 0.15); // 調整位置
  drawScoreBadge();
}

function drawResultState() {
  // 勝負標題與特效
  if (gameResultText === "恭喜你贏了！") {
    for (let p of particles) { p.update(); p.display(); }
    fill(255, 200, 0, 150); rect(0, 0, width, 120);
    fill(255, 230, 100); textSize(40); textAlign(CENTER, CENTER);
    text("🎉 恭喜你贏了！ 🎉", width / 2, 60);
  } else {
    fill(0, 0, 0, 150); rect(0, 0, width, 120);
    fill(255); textSize(40); textAlign(CENTER, CENTER);
    text(gameResultText, width / 2, 60);
  }

  // 勝負描述條 (修正至全螢幕比例)
  fill(0, 0, 0, 180); noStroke();
  rect(0, height - 160, width, 80);
  let pEmoji = playerChoice === "石頭" ? "✊" : playerChoice === "布" ? "🖐️" : "✌️";
  let cEmoji = computerChoice === "石頭" ? "✊" : computerChoice === "布" ? "🖐️" : "✌️";
  fill(255); textSize(30); textAlign(CENTER, CENTER);
  text(`你的 ${pEmoji}${playerChoice} 打敗了 電腦的 ${cEmoji}${computerChoice}`, width / 2, height - 120);

  drawScoreBadge();

  if (millis() - stateTimer > 2500) { particles = []; gameState = 'MENU'; }
}

function drawMenuState() {
  fill(0, 0, 0, 160); rect(0, 0, width, height);
  fill(255); textSize(46); textAlign(CENTER, CENTER);
  text("再玩一局？", width / 2, height / 2 - 100);

  // 數據列
  fill(40, 40, 40, 200); rect(width/2 - 160, height/2 - 45, 320, 45, 10);
  fill(255); textSize(20);
  text(`✅ ${wins}勝  ❌ ${losses}敗  🤝 ${ties}平`, width / 2, height / 2 - 22);

  textSize(18); fill(200);
  text("點擊按鈕，或比出 👍 選擇", width / 2, height / 2 + 30);

  // 按鈕 (加大尺寸以利觸控)
  let btnY = height / 2 + 80;
  fill(200, 50, 30); rect(width / 2 - 150, btnY, 130, 55, 28);
  fill(255); textSize(22); text("🏠 結束", width / 2 - 85, btnY + 27);
  stroke(100, 255, 100); strokeWeight(3); fill(255); rect(width / 2 + 20, btnY, 130, 55, 28);
  noStroke(); fill(0, 200, 50); text("🎮 繼續", width / 2 + 85, btnY + 27);

  fill(255, 255, 255, 180); textSize(16);
  text("💡 右手比 👍 繼續  ·  左手比 👍 結束", width / 2, height - 120);
}

function drawScoreBadge() {
  fill(0, 150, 50); rect(width - 120, 30, 95, 40, 5);
  fill(255); textSize(18); textAlign(CENTER, CENTER);
  text(`  ${wins} 勝`, width - 72, 50);
}

function drawBottomBar() {
  fill(15, 15, 35); rect(0, height - 50, width, 50);
  fill(255, 255, 255, 150); textSize(15); textAlign(LEFT, CENTER);
  text("✊ 石頭   🖐️ 布   ✌️ 剪刀  |  AI 即時手勢辨識猜拳", 30, height - 25);
}

// 滑鼠點擊選單邏輯
function mousePressed() {
  if (gameState === 'MENU') {
    let btnY = height / 2 + 80;
    if (mouseX > width/2 - 150 && mouseX < width/2 - 20 && mouseY > btnY && mouseY < btnY + 55) { wins = 0; losses = 0; ties = 0; gameState = 'PLAYING'; }
    if (mouseX > width/2 + 20 && mouseX < width/2 + 150 && mouseY > btnY && mouseY < btnY + 55) gameState = 'PLAYING';
  }
}

// 粒子特效類別
class Particle {
  constructor(x, y) {
    this.x = x; this.y = y; this.vx = random(-4, 4); this.vy = random(-2, 5);
    this.color = color(random(255), random(255), random(255)); this.size = random(6, 14);
  }
  update() { this.x += this.vx; this.y += this.vy; this.vy -= 0.1; /* 稍微向上浮 */}
  display() { noStroke(); fill(this.color); ellipse(this.x, this.y, this.size); }
}
