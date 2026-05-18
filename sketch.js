let video;
let hands;
let predictions = [];

// 遊戲狀態控制：'PLAYING' (猜拳中), 'RESULT' (顯示勝負), 'MENU' (再玩一局選單)
let gameState = 'PLAYING'; 

// 遊戲數據
let wins = 0;
let losses = 0;
let ties = 0;

let playerChoice = "";
let computerChoice = "";
let gameResultText = "";
let stateTimer = 0;

// 粒子特效陣列
let particles = [];

// 偵測手勢冷卻，防止選單連點
let choiceCooldown = 0; 

function setup() {
  // 💡 修改為全螢幕畫布
  createCanvas(windowWidth, windowHeight);
  
  // 初始化視訊
  video = createCapture(VIDEO);
  // 💡 視訊鏡頭同樣維持全螢幕比例填滿（或是可以維持固定比例，這裡讓它填滿畫布）
  video.size(windowWidth, windowHeight);
  video.hide();

  // 初始化 MediaPipe Hands
  hands = new Hands({
    locateFile: (file) => `https://cdn.jsdelivr.net/npm/@mediapipe/hands/${file}`
  });

  hands.setOptions({
    maxNumHands: 1,
    modelComplexity: 1,
    minDetectionConfidence: 0.7,
    minTrackingConfidence: 0.5
  });

  hands.onResults(onHandsResults);

  // 啟動攝影機並傳送給 MediaPipe
  const camera = new Camera(video.elt, {
    onFrame: async () => {
      await hands.send({ image: video.elt });
    },
    width: windowWidth,
    height: windowHeight
  });
  camera.start();
}

// 💡 新增：當瀏覽器視窗大小改變時，自動調整畫布與視訊大小
function windowResized() {
  resizeCanvas(windowWidth, windowHeight);
  video.size(windowWidth, windowHeight);
}

function draw() {
  // 鏡頭水平翻轉（鏡像比較直覺）
  translate(width, 0);
  scale(-1, 1);
  // 💡 讓視訊影像完美填滿全螢幕
  image(video, 0, 0, width, height);
  // 恢復座標系以方便畫文字與 UI
  resetMatrix();

  // 更新冷卻時間
  if (choiceCooldown > 0) choiceCooldown--;

  // 根據遊戲狀態執行對應畫面
  if (gameState === 'PLAYING') {
    drawPlayingState();
  } else if (gameState === 'RESULT') {
    drawResultState();
  } else if (gameState === 'MENU') {
    drawMenuState();
  }

  // 底部固定裝飾條
  drawBottomBar();
}

// 接收 MediaPipe 偵測結果
function onHandsResults(results) {
  predictions = results.multiHandLandmarks;
  
  if (predictions && predictions.length > 0 && choiceCooldown === 0) {
    let landmarks = predictions[0];
    let isLeftHand = results.multiHandedness[0].label === "Left"; 

    if (gameState === 'PLAYING') {
      let choice = evaluateRPS(landmarks);
      if (choice !== "Unknown") {
        playerChoice = choice;
        playGame(playerChoice);
      }
    } else if (gameState === 'MENU') {
      let thumbUp = checkThumbUp(landmarks);
      if (thumbUp) {
        choiceCooldown = 45; // 設置冷卻時間防止重複觸發
        if (isLeftHand) { 
          gameState = 'PLAYING';
        } else {
          wins = 0; losses = 0; ties = 0;
          gameState = 'PLAYING';
        }
      }
    }
  }
}

// 判斷 剪刀、石頭、布 手勢
function evaluateRPS(lm) {
  let indexIsOpen = lm[8].y < lm[6].y;
  let middleIsOpen = lm[12].y < lm[10].y;
  let ringIsOpen = lm[16].y < lm[14].y;
  let pinkyIsOpen = lm[20].y < lm[18].y;

  if (indexIsOpen && middleIsOpen && !ringIsOpen && !pinkyIsOpen) {
    return "剪刀";
  }
  if (indexIsOpen && middleIsOpen && ringIsOpen && pinkyIsOpen) {
    return "布";
  }
  if (!indexIsOpen && !middleIsOpen && !ringIsOpen && !pinkyIsOpen) {
    return "石頭";
  }
  return "Unknown";
}

// 判斷是否為「大拇指比讚」手勢
function checkThumbUp(lm) {
  let thumbUp = lm[4].y < lm[2].y;
  let indexClosed = lm[8].y > lm[6].y;
  let middleClosed = lm[12].y > lm[10].y;
  return thumbUp && indexClosed && middleClosed;
}

// 猜拳勝負邏輯
function playGame(player) {
  let choices = ["石頭", "布", "剪刀"];
  computerChoice = random(choices);
  
  if (player === computerChoice) {
    gameResultText = "平手！";
    ties++;
  } else if (
    (player === "石頭" && computerChoice === "剪刀") ||
    (player === "布" && computerChoice === "石頭") ||
    (player === "剪刀" && computerChoice === "布")
  ) {
    gameResultText = "恭喜你贏了！";
    wins++;
    for(let i=0; i<60; i++) particles.push(new Particle(width/2, 100));
  } else {
    gameResultText = "你輸了！";
    losses++;
  }
  
  gameState = 'RESULT';
  stateTimer = millis(); 
}

// --- 介面繪製各個函式 ---

function drawPlayingState() {
  fill(255);
  textSize(24);
  textAlign(CENTER, CENTER);
  text("請舉起手勢出拳 (✊石頭 🖐️布 ✌️剪刀)", width / 2, 60);
  
  drawScoreBadge();
}

function drawResultState() {
  if (gameResultText === "恭喜你贏了！") {
    for (let p of particles) {
      p.update();
      p.display();
    }
    
    fill(255, 200, 0, 150);
    rect(0, 0, width, 100); // 💡 全螢幕稍微加大頂部高度
    
    fill(255, 230, 100);
    textSize(38);
    textAlign(CENTER, CENTER);
    text("🎉 恭喜你贏了！ 🎉", width / 2, 50);
  } else {
    fill(0, 0, 0, 150);
    rect(0, 0, width, 100);
    fill(255);
    textSize(38);
    textAlign(CENTER, CENTER);
    text(gameResultText, width / 2, 50);
  }

  // 中間黑底半透明文字條
  fill(0, 0, 0, 180);
  noStroke();
  rect(0, height - 160, width, 70);

  let pEmoji = playerChoice === "石頭" ? "✊" : playerChoice === "布" ? "🖐️" : "✌️";
  let cEmoji = computerChoice === "石頭" ? "✊" : computerChoice === "布" ? "🖐️" : "✌️";

  fill(255);
  textSize(28);
  textAlign(CENTER, CENTER);
  text(`你的 ${pEmoji}${playerChoice} 打敗了 電腦的 ${cEmoji}${computerChoice}`, width / 2, height - 125);

  drawScoreBadge();

  if (millis() - stateTimer > 2500) {
    particles = [];
    gameState = 'MENU';
  }
}

function drawMenuState() {
  fill(0, 0, 0, 160);
  rect(0, 0, width, height);

  fill(255);
  textSize(46);
  textAlign(CENTER, CENTER);
  text("再玩一局？", width / 2, height / 2 - 100);

  // 中間數據列
  fill(40, 40, 40, 200);
  rect(width/2 - 160, height/2 - 45, 320, 45, 10);
  fill(255);
  textSize(20);
  text(`✅ ${wins}勝  ❌ ${losses}敗  🤝 ${ties}平`, width / 2, height / 2 - 22);

  // 提示點擊或比讚
  textSize(18);
  fill(200);
  text("點擊按鈕，或比出 👍 選擇", width / 2, height / 2 + 30);

  // 繪製「結束」按鈕 (左紅色)
  let btnY = height / 2 + 80;
  fill(200, 50, 30);
  rect(width / 2 - 150, btnY, 130, 55, 28);
  fill(255);
  textSize(22);
  text("🏠 結束", width / 2 - 85, btnY + 27);

  // 繪製「繼續」按鈕 (右白色帶綠光)
  stroke(100, 255, 100);
  strokeWeight(3);
  fill(255);
  rect(width / 2 + 20, btnY, 130, 55, 28);
  noStroke();
  fill(0, 200, 50);
  text("🎮 繼續", width / 2 + 85, btnY + 27);

  // 底部手勢小提示
  fill(255, 255, 255, 180);
  textSize(16);
  text("💡 右手比 👍 繼續  ·  左手比 👍 結束", width / 2, height - 120);
}

function drawScoreBadge() {
  fill(0, 150, 50);
  // 💡 調整右上角計分板的位置
  rect(width - 110, 25, 85, 35, 5);
  fill(255);
  textSize(18);
  textAlign(CENTER, CENTER);
  text(`  ${wins} 勝`, width - 67, 42);
}

function drawBottomBar() {
  fill(15, 15, 35);
  rect(0, height - 50, width, 50);
  
  fill(255, 255, 255, 150);
  textSize(15);
  textAlign(LEFT, CENTER);
  text("✊ 石頭   🖐️ 布   ✌️ 剪刀  |  AI 即時手勢辨識猜拳 — 請允許攝影機存取", 30, height - 25);
}

function mousePressed() {
  if (gameState === 'MENU') {
    let btnY = height / 2 + 80;
    // 點擊結束
    if (mouseX > width/2 - 150 && mouseX < width/2 - 20 && mouseY > btnY && mouseY < btnY + 55) {
      wins = 0; losses = 0; ties = 0;
      gameState = 'PLAYING';
    }
    // 點擊繼續
    if (mouseX > width/2 + 20 && mouseX < width/2 + 150 && mouseY > btnY && mouseY < btnY + 55) {
      gameState = 'PLAYING';
    }
  }
}

class Particle {
  constructor(x, y) {
    this.x = random(width);
    this.y = random(-50, 0);
    this.vx = random(-2, 2);
    this.vy = random(2, 6);
    this.color = color(random(255), random(255), random(255));
    this.size = random(6, 14);
  }
  update() {
    this.x += this.vx;
    this.y += this.vy;
  }
  display() {
    noStroke();
    fill(this.color);
    ellipse(this.x, this.y, this.size);
  }
}