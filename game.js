// ゲーム設定
const GAME_CONFIG = {
    CANVAS_WIDTH: 800,
    CANVAS_HEIGHT: 600,
    GRID_COLS: 15,
    GRID_ROWS: 26,
    MARGIN: 15,
    PLAYER_SPEED: 1.5,
    MISSILE_SPEED: 3,
    ENEMY_SPEED: 1.0  // 0.5から1.0に変更してより分かりやすく
};

// ランキング管理クラス
class RankingManager {
    constructor() {
        this.rankings = this.loadRankings();
    }
    
    loadRankings() {
        try {
            const saved = localStorage.getItem('spaceInvadorRankings');
            return saved ? JSON.parse(saved) : [];
        } catch (error) {
            console.error('ランキング読み込みエラー:', error);
            return [];
        }
    }
    
    saveRankings() {
        try {
            localStorage.setItem('spaceInvadorRankings', JSON.stringify(this.rankings));
        } catch (error) {
            console.error('ランキング保存エラー:', error);
        }
    }
    
    addScore(name, score) {
        const entry = {
            name: name || 'Anonymous',
            score: score,
            date: new Date().toLocaleDateString('ja-JP')
        };
        
        this.rankings.push(entry);
        this.rankings.sort((a, b) => b.score - a.score); // 降順ソート
        this.rankings = this.rankings.slice(0, 10); // 上位10位まで保持
        this.saveRankings();
        
        return this.rankings.findIndex(r => r === entry) + 1; // 順位を返す
    }
    
    getRankings() {
        return this.rankings;
    }
    
    clearRankings() {
        this.rankings = [];
        this.saveRankings();
    }
}

// 画像管理クラス
class ImageManager {
    constructor() {
        this.images = {};
        this.loadedCount = 0;
        this.totalImages = 0;
        this.onAllLoaded = null;
    }
    
    loadImages(imageList, callback) {
        this.totalImages = Object.keys(imageList).length;
        this.onAllLoaded = callback;
        
        for (const [key, src] of Object.entries(imageList)) {
            const img = new Image();
            img.onload = () => {
                this.loadedCount++;
                if (this.loadedCount === this.totalImages && this.onAllLoaded) {
                    this.onAllLoaded();
                }
            };
            img.onerror = () => {
                console.error(`画像の読み込みに失敗: ${src}`);
                this.loadedCount++;
                if (this.loadedCount === this.totalImages && this.onAllLoaded) {
                    this.onAllLoaded();
                }
            };
            img.src = src;
            this.images[key] = img;
        }
    }
    
    get(key) {
        return this.images[key];
    }
    
    isLoaded() {
        return this.loadedCount === this.totalImages;
    }
}

// ゲーム状態
const GAME_STATES = {
    START: 'start',
    NAME_INPUT: 'name_input',
    PLAYING: 'playing',
    GAME_OVER: 'game_over',
    RANKING: 'ranking'
};

class Game {
    constructor() {
        console.log('Gameクラス初期化開始');
        this.canvas = document.getElementById('gameCanvas');
        this.ctx = this.canvas.getContext('2d');
        console.log('Canvas取得完了:', this.canvas);
        this.state = GAME_STATES.START;
        this.score = 0;
        this.lives = 3;
        this.playerName = '';
        
        // ランキング管理
        this.rankingManager = new RankingManager();
        
        // 画像管理
        this.imageManager = new ImageManager();
        
        // ゲームオブジェクト
        this.player = null;
        this.missiles = [];
        this.enemies = [];
        this.enemyMissiles = [];
        
        // キー入力
        this.keys = {};
        
        console.log('画像読み込み開始');
        this.loadImages();
    }
    
    loadImages() {
        const imageList = {
            ec2: 'images/ec2.png',
            azure: 'images/azure.png',
            bot: 'images/bot.png',
            translate: 'images/translate.png',
            firewall: 'images/firewall.png',
            bicep: 'images/bicep.png',
            kubernetes: 'images/kubernetes.png'
        };
        
        this.imageManager.loadImages(imageList, () => {
            console.log('全画像読み込み完了');
            this.init();
        });
    }
    
    init() {
        console.log('init()メソッド開始');
        this.setupEventListeners();
        console.log('イベントリスナー設定完了');
        this.state = GAME_STATES.START;
        console.log('ゲームループ開始');
        this.gameLoop();
    }
    
    setupEventListeners() {
        // キーボード入力
        document.addEventListener('keydown', (e) => {
            this.keys[e.code] = true;
            
            if (e.code === 'Space') {
                e.preventDefault();
                if (this.state === GAME_STATES.PLAYING) {
                    this.fireMissile();
                }
            }
        });
        
        document.addEventListener('keyup', (e) => {
            this.keys[e.code] = false;
        });
    }
    
    showStartScreen() {
        this.ctx.fillStyle = '#000';
        this.ctx.fillRect(0, 0, GAME_CONFIG.CANVAS_WIDTH, GAME_CONFIG.CANVAS_HEIGHT);
        
        // スタート画面にも星空を表示
        if (!this.stars) {
            this.initStars();
        }
        this.renderStars(this.ctx);
        
        if (!this.imageManager.isLoaded()) {
            // 画像読み込み中
            this.ctx.fillStyle = '#fff';
            this.ctx.font = '24px Courier New';
            this.ctx.textAlign = 'center';
            this.ctx.fillText('Loading Images...', GAME_CONFIG.CANVAS_WIDTH / 2, GAME_CONFIG.CANVAS_HEIGHT / 2);
            return;
        }
        
        this.ctx.fillStyle = '#fff';
        this.ctx.font = '32px Courier New';
        this.ctx.textAlign = 'center';
        this.ctx.fillText('Space Invador', GAME_CONFIG.CANVAS_WIDTH / 2, 200);
        
        this.ctx.font = '16px Courier New';
        this.ctx.fillText('-Another CSP\'s Attack-', GAME_CONFIG.CANVAS_WIDTH / 2, 240);
        this.ctx.fillText('矢印キー: 移動', GAME_CONFIG.CANVAS_WIDTH / 2, 280);
        this.ctx.fillText('スペースキー: ミサイル発射', GAME_CONFIG.CANVAS_WIDTH / 2, 300);
        this.ctx.fillText('Enterキー: ゲーム開始', GAME_CONFIG.CANVAS_WIDTH / 2, 340);
        this.ctx.fillText('Rキー: ランキング表示', GAME_CONFIG.CANVAS_WIDTH / 2, 360);
        
        // キー入力処理
        const startHandler = (e) => {
            if (e.code === 'Enter') {
                document.removeEventListener('keydown', startHandler);
                this.showNameInput();
            } else if (e.code === 'KeyR') {
                document.removeEventListener('keydown', startHandler);
                this.showRanking();
            }
        };
        document.addEventListener('keydown', startHandler);
    }
    
    showNameInput() {
        this.state = GAME_STATES.NAME_INPUT;
        this.playerName = '';
        
        // HTML入力要素を作成
        const inputContainer = document.createElement('div');
        inputContainer.id = 'nameInputContainer';
        inputContainer.style.cssText = `
            position: absolute;
            top: 50%;
            left: 50%;
            transform: translate(-50%, -50%);
            background: rgba(0, 0, 0, 0.9);
            padding: 20px;
            border: 2px solid #fff;
            border-radius: 10px;
            text-align: center;
            color: #fff;
            font-family: 'Courier New', monospace;
        `;
        
        inputContainer.innerHTML = `
            <h3>ニックネーム入力 (最大10文字)</h3>
            <input type="text" id="playerNameInput" maxlength="10" 
                   style="background: #000; color: #fff; border: 1px solid #fff; 
                          padding: 5px; font-family: 'Courier New', monospace; font-size: 16px;">
            <br><br>
            <button id="startGameBtn">ゲーム開始</button>
            <button id="backToMenuBtn">戻る</button>
        `;
        
        document.body.appendChild(inputContainer);
        
        const nameInput = document.getElementById('playerNameInput');
        const startBtn = document.getElementById('startGameBtn');
        const backBtn = document.getElementById('backToMenuBtn');
        
        nameInput.focus();
        
        const startGame = () => {
            this.playerName = nameInput.value.trim() || 'Anonymous';
            document.body.removeChild(inputContainer);
            this.startGame();
        };
        
        const backToMenu = () => {
            document.body.removeChild(inputContainer);
            this.state = GAME_STATES.START;
        };
        
        startBtn.addEventListener('click', startGame);
        backBtn.addEventListener('click', backToMenu);
        nameInput.addEventListener('keydown', (e) => {
            if (e.code === 'Enter') {
                startGame();
            } else if (e.code === 'Escape') {
                backToMenu();
            }
        });
    }
        this.state = GAME_STATES.RANKING;
        
        this.ctx.fillStyle = '#000';
        this.ctx.fillRect(0, 0, GAME_CONFIG.CANVAS_WIDTH, GAME_CONFIG.CANVAS_HEIGHT);
        
        // 星空背景
        this.renderStars(this.ctx);
        
        this.ctx.fillStyle = '#fff';
        this.ctx.font = '32px Courier New';
        this.ctx.textAlign = 'center';
        this.ctx.fillText('ランキング', GAME_CONFIG.CANVAS_WIDTH / 2, 100);
        
        const rankings = this.rankingManager.getRankings();
        
        if (rankings.length === 0) {
            this.ctx.font = '16px Courier New';
            this.ctx.fillText('まだランキングがありません', GAME_CONFIG.CANVAS_WIDTH / 2, 200);
        } else {
            this.ctx.font = '16px Courier New';
            this.ctx.textAlign = 'left';
            
            for (let i = 0; i < rankings.length; i++) {
                const rank = rankings[i];
                const y = 150 + i * 30;
                
                // 順位
                this.ctx.fillText(`${i + 1}.`, 150, y);
                // 名前
                this.ctx.fillText(rank.name, 200, y);
                // スコア
                this.ctx.textAlign = 'right';
                this.ctx.fillText(rank.score.toString(), 550, y);
                // 日付
                this.ctx.fillText(rank.date, 650, y);
                this.ctx.textAlign = 'left';
            }
        }
        
        this.ctx.textAlign = 'center';
        this.ctx.fillText('Escキーで戻る', GAME_CONFIG.CANVAS_WIDTH / 2, 500);
        
        // Escキーで戻る
        const backHandler = (e) => {
            if (e.code === 'Escape') {
                document.removeEventListener('keydown', backHandler);
                this.state = GAME_STATES.START;
            }
        };
        document.addEventListener('keydown', backHandler);
    }
        this.state = GAME_STATES.NAME_INPUT;
        this.playerName = '';
        
        // HTML入力要素を作成
        const inputContainer = document.createElement('div');
        inputContainer.id = 'nameInputContainer';
        inputContainer.style.cssText = `
            position: absolute;
            top: 50%;
            left: 50%;
            transform: translate(-50%, -50%);
            background: rgba(0, 0, 0, 0.9);
            padding: 20px;
            border: 2px solid #fff;
            border-radius: 10px;
            text-align: center;
            color: #fff;
            font-family: 'Courier New', monospace;
        `;
        
        inputContainer.innerHTML = `
            <h3>ニックネーム入力 (最大10文字)</h3>
            <input type="text" id="playerNameInput" maxlength="10" 
                   style="background: #000; color: #fff; border: 1px solid #fff; 
                          padding: 5px; font-family: 'Courier New', monospace; font-size: 16px;">
            <br><br>
            <button id="startGameBtn">ゲーム開始</button>
            <button id="backToMenuBtn">戻る</button>
        `;
        
        document.body.appendChild(inputContainer);
        
        const nameInput = document.getElementById('playerNameInput');
        const startBtn = document.getElementById('startGameBtn');
        const backBtn = document.getElementById('backToMenuBtn');
        
        nameInput.focus();
        
        const startGame = () => {
            this.playerName = nameInput.value.trim() || 'Anonymous';
            document.body.removeChild(inputContainer);
            this.startGame();
        };
        
        const backToMenu = () => {
            document.body.removeChild(inputContainer);
            this.state = GAME_STATES.START;
        };
        
        startBtn.addEventListener('click', startGame);
        backBtn.addEventListener('click', backToMenu);
        nameInput.addEventListener('keydown', (e) => {
            if (e.code === 'Enter') {
                startGame();
            } else if (e.code === 'Escape') {
                backToMenu();
            }
        });
    }
    
    startGame() {
        this.state = GAME_STATES.PLAYING;
        this.score = 0;
        this.lives = 3;
        
        // 敵の統計情報
        this.kubernetesKilled = 0; // Kubernetes撃破数
        
        // スコア減少システム
        this.lastScoreDecrease = Date.now();
        this.scoreDecreaseInterval = 1000; // 1秒ごと
        
        // ミサイルを初期化
        this.missiles = [];
        this.enemyMissiles = [];
        
        // 星空背景の初期化
        this.initStars();
        
        // グローバル参照を設定（Botのミサイル発射用）
        window.gameInstance = this;
        
        // プレイヤー初期化
        this.player = new Player(GAME_CONFIG.CANVAS_WIDTH / 2, GAME_CONFIG.CANVAS_HEIGHT - 50, this.imageManager);
        
        // 敵初期化
        this.initEnemies();
        
        this.updateUI();
    }
    
    initStars() {
        this.stars = [];
        const numStars = 100; // 星の数
        
        for (let i = 0; i < numStars; i++) {
            this.stars.push({
                x: Math.random() * GAME_CONFIG.CANVAS_WIDTH,
                y: Math.random() * GAME_CONFIG.CANVAS_HEIGHT,
                size: Math.random() * 2 + 1, // 1-3ピクセル
                brightness: Math.random() * 0.5 + 0.5 // 0.5-1.0の明度
            });
        }
    }
    
    renderStars(ctx) {
        ctx.fillStyle = '#ffffff';
        this.stars.forEach(star => {
            ctx.globalAlpha = star.brightness;
            ctx.fillRect(star.x, star.y, star.size, star.size);
        });
        ctx.globalAlpha = 1.0; // 透明度をリセット
    }
    
    initEnemies() {
        this.enemies = [];
        const enemyRows = 4;
        const enemyCols = 8;
        const enemySpacing = 60;
        const startX = 100;
        const startY = 150; // Azureのスペースを確保するため下げる
        
        // 最上部にAzureを配置（大きいサイズ）
        const azureX = GAME_CONFIG.CANVAS_WIDTH / 2 - 30; // 中央配置
        const azureY = 50; // 最上部
        const azure = new Enemy(azureX, azureY, 'azure', this.imageManager);
        this.enemies.push(azure);
        
        // Azureの直下にFirewallを配置
        const firewallX = azureX + 15; // Azureの中央下
        const firewallY = azureY + 50; // Azureの直下
        const firewall = new Enemy(firewallX, firewallY, 'firewall', this.imageManager);
        this.enemies.push(firewall);
        
        // 仕様に基づく敵配置
        // Kubernetes: 10体
        // Bot: 5体
        // Translate: 1体
        
        for (let row = 0; row < enemyRows; row++) {
            for (let col = 0; col < enemyCols; col++) {
                const x = startX + col * enemySpacing;
                const y = startY + row * enemySpacing;
                
                let type = 'kubernetes'; // デフォルトはKubernetes
                
                // 特定位置に特別な敵を配置
                if (row === 1 && col === 0) {
                    type = 'translate'; // Translate
                } else if (row === 1 && col < 6) {
                    type = 'bot'; // Bot 5体
                }
                // 残りはKubernetes
                
                this.enemies.push(new Enemy(x, y, type, this.imageManager));
            }
        }
    }
    
    fireMissile() {
        if (this.player && this.player.canFire()) {
            if (this.player.isReversed) {
                // 反転中は下向きミサイル（敵を攻撃できない）
                this.missiles.push(new Missile(this.player.x + this.player.width / 2, this.player.y + this.player.height + 10, 1));
                console.log('下向きミサイル発射（無効）');
            } else {
                // 通常は上向きミサイル
                this.missiles.push(new Missile(this.player.x + this.player.width / 2, this.player.y - 20, -1));
            }
            this.player.lastFired = Date.now();
        }
    }
    
    update() {
        if (this.state !== GAME_STATES.PLAYING) return;
        
        // スコア減少処理（1秒ごとにマイナス100）
        const now = Date.now();
        if (now - this.lastScoreDecrease >= this.scoreDecreaseInterval) {
            this.score = Math.max(0, this.score - 100); // スコアが負にならないように
            this.lastScoreDecrease = now;
            this.updateUI();
        }
        
        // 星のきらめき効果
        this.updateStars();
        
        // プレイヤー更新
        if (this.player) {
            this.player.update(this.keys);
        }
        
        // ミサイル更新
        this.missiles = this.missiles.filter(missile => {
            missile.update();
            return missile.y > 0 && missile.y < GAME_CONFIG.CANVAS_HEIGHT;
        });
        
        // 敵ミサイル更新
        this.enemyMissiles = this.enemyMissiles.filter(missile => {
            missile.update();
            return missile.y > 0 && missile.y < GAME_CONFIG.CANVAS_HEIGHT;
        });
        
        // 敵更新
        this.enemies.forEach(enemy => enemy.update());
        
        // 衝突判定
        this.checkCollisions();
        
        // ゲーム終了条件チェック
        this.checkGameEnd();
    }
    
    updateStars() {
        this.stars.forEach(star => {
            // ランダムに明度を変化させてきらめき効果
            if (Math.random() < 0.02) { // 2%の確率で明度変更
                star.brightness = Math.random() * 0.5 + 0.5;
            }
        });
    }
    
    checkCollisions() {
        // プレイヤーミサイルと敵の衝突
        for (let i = this.missiles.length - 1; i >= 0; i--) {
            const missile = this.missiles[i];
            
            // 下向きミサイル（反転中）は敵に当たらない
            if (missile.speed > 0) {
                continue;
            }
            
            // Firewallのバリアとの衝突チェック（最優先）
            const firewall = this.enemies.find(e => e.type === 'firewall');
            if (firewall && firewall.barrierActive && firewall.barrierBounds) {
                if (this.isCollidingWithBarrier(missile, firewall.barrierBounds)) {
                    this.missiles.splice(i, 1);
                    firewall.damageBarrier(1);
                    console.log(`バリアにヒット！残りライフ: ${firewall.barrierLife}`);
                    this.updateUI();
                    continue; // 次のミサイルへ
                }
            }
            
            for (let j = this.enemies.length - 1; j >= 0; j--) {
                const enemy = this.enemies[j];
                if (this.isColliding(missile, enemy)) {
                    this.missiles.splice(i, 1);
                    
                    // Translateの特殊効果
                    if (enemy.type === 'translate') {
                        // ライフを減らす代わりにプレイヤーを反転
                        this.player.applyTranslateEffect();
                        
                        // Translateのライフを減らす
                        const isDestroyed = enemy.takeDamage(1);
                        if (isDestroyed) {
                            this.enemies.splice(j, 1);
                            this.score += this.getScoreForEnemy('translate');
                            console.log('Translate撃破！');
                        }
                    } else {
                        // 他の敵は通常通り
                        const isDestroyed = enemy.takeDamage(1);
                        
                        if (isDestroyed) {
                            // 敵を撃破
                            const enemyType = enemy.type;
                            this.enemies.splice(j, 1);
                            
                            // スコア加算
                            this.score += this.getScoreForEnemy(enemyType);
                            
                            // Kubernetes撃破カウント
                            if (enemyType === 'kubernetes') {
                                this.kubernetesKilled++;
                                console.log(`Kubernetes撃破数: ${this.kubernetesKilled}`);
                                
                                // 5体撃破で1体復活
                                if (this.kubernetesKilled % 5 === 0) {
                                    this.spawnKubernetes();
                                }
                            }
                        }
                    }
                    
                    this.updateUI();
                    break;
                }
            }
        }
        
        // 敵ミサイルとプレイヤーの衝突
        for (let i = this.enemyMissiles.length - 1; i >= 0; i--) {
            const missile = this.enemyMissiles[i];
            if (this.player && this.isColliding(missile, this.player)) {
                this.enemyMissiles.splice(i, 1);
                console.log('EC2が敵ミサイルに被弾！ゲームオーバー');
                
                // 即ゲームオーバー
                this.gameOver(false);
                return;
            }
        }
        
        // Azureのライフ監視とFirewallバリア発動
        this.checkFirewallBarrier();
    }
    
    // バリアとの当たり判定
    isCollidingWithBarrier(missile, barrierBounds) {
        return missile.x < barrierBounds.x + barrierBounds.width &&
               missile.x + missile.width > barrierBounds.x &&
               missile.y < barrierBounds.y + barrierBounds.height &&
               missile.y + missile.height > barrierBounds.y;
    }
    
    checkFirewallBarrier() {
        const azure = this.enemies.find(enemy => enemy.type === 'azure');
        const firewall = this.enemies.find(enemy => enemy.type === 'firewall');
        
        if (azure && firewall && azure.life <= 10 && !firewall.barrierActive) {
            firewall.activateBarrier();
        }
    }
    
    getScoreForEnemy(type) {
        switch (type) {
            case 'azure': return 1000;
            case 'translate': return 300;
            case 'bot': return 200;
            case 'kubernetes': return 150;
            case 'firewall': return 250;
            case 'bicep': return 500;
            default: return 100;
        }
    }
    
    spawnKubernetes() {
        // 既存の敵の最前列（最大のy座標＝プレイヤーに最も近い位置）を見つける
        let frontLineY = 0;
        this.enemies.forEach(enemy => {
            if (enemy.y > frontLineY) {
                frontLineY = enemy.y;
            }
        });
        
        // 最前列より少し前（プレイヤー側）に配置（敵がいない場合は初期位置）
        const spawnY = this.enemies.length > 0 ? frontLineY + 40 : 100;
        
        // 新しいKubernetesを最前列にランダムな位置で復活
        const x = GAME_CONFIG.MARGIN + Math.random() * (GAME_CONFIG.CANVAS_WIDTH - 2 * GAME_CONFIG.MARGIN - 30);
        
        const newKubernetes = new Enemy(x, spawnY, 'kubernetes', this.imageManager);
        
        // 復活したKubernetesは1.5倍速
        console.log('復活前のスピード:', newKubernetes.speed);
        newKubernetes.speed = GAME_CONFIG.ENEMY_SPEED * 1.5;
        newKubernetes.isRevived = true; // 復活フラグ
        console.log('復活後のスピード:', newKubernetes.speed);
        console.log('基本スピード:', GAME_CONFIG.ENEMY_SPEED);
        
        this.enemies.push(newKubernetes);
        
        console.log(`Kubernetes復活！最前列位置: (${x}, ${spawnY}) スピード: ${newKubernetes.speed}`);
    }
    
    isColliding(obj1, obj2) {
        return obj1.x < obj2.x + obj2.width &&
               obj1.x + obj1.width > obj2.x &&
               obj1.y < obj2.y + obj2.height &&
               obj1.y + obj1.height > obj2.y;
    }
    
    checkGameEnd() {
        // Azure撃破でゲームクリア
        const azureExists = this.enemies.some(enemy => enemy.type === 'azure');
        if (!azureExists) {
            this.gameOver(true);
            return;
        }
        
        // 全敵撃破（Azureも含む）
        if (this.enemies.length === 0) {
            this.gameOver(true);
            return;
        }
        
        // 敵が最下部到達
        for (let enemy of this.enemies) {
            if (enemy.y > GAME_CONFIG.CANVAS_HEIGHT - 100) {
                this.gameOver(false);
                break;
            }
        }
    }
    
    gameOver(victory) {
        this.state = GAME_STATES.GAME_OVER;
        
        // ランキングに登録
        const rank = this.rankingManager.addScore(this.playerName, this.score);
        
        this.ctx.fillStyle = 'rgba(0, 0, 0, 0.8)';
        this.ctx.fillRect(0, 0, GAME_CONFIG.CANVAS_WIDTH, GAME_CONFIG.CANVAS_HEIGHT);
        
        this.ctx.fillStyle = '#fff';
        this.ctx.font = '32px Courier New';
        this.ctx.textAlign = 'center';
        
        if (victory) {
            this.ctx.fillText('You are AWSome!', GAME_CONFIG.CANVAS_WIDTH / 2, 200);
        } else {
            this.ctx.fillText('The environment is full of Azure,', GAME_CONFIG.CANVAS_WIDTH / 2, 180);
            this.ctx.fillText('and no one is supporting it.', GAME_CONFIG.CANVAS_WIDTH / 2, 220);
        }
        
        this.ctx.font = '20px Courier New';
        this.ctx.fillText(`プレイヤー: ${this.playerName}`, GAME_CONFIG.CANVAS_WIDTH / 2, 280);
        this.ctx.fillText(`最終スコア: ${this.score}`, GAME_CONFIG.CANVAS_WIDTH / 2, 310);
        
        if (rank <= 10) {
            this.ctx.fillStyle = '#ffff00';
            this.ctx.fillText(`ランキング ${rank}位！`, GAME_CONFIG.CANVAS_WIDTH / 2, 340);
            this.ctx.fillStyle = '#fff';
        }
        
        this.ctx.font = '16px Courier New';
        this.ctx.fillText('Rキーでリスタート', GAME_CONFIG.CANVAS_WIDTH / 2, 400);
        this.ctx.fillText('Tキーでランキング表示', GAME_CONFIG.CANVAS_WIDTH / 2, 420);
        
        // リスタート・ランキング処理
        const gameOverHandler = (e) => {
            if (e.code === 'KeyR') {
                document.removeEventListener('keydown', gameOverHandler);
                this.startGame();
            } else if (e.code === 'KeyT') {
                document.removeEventListener('keydown', gameOverHandler);
                this.showRanking();
            }
        };
        document.addEventListener('keydown', gameOverHandler);
    }
    
    render() {
        if (this.state === GAME_STATES.START) {
            // スタート画面を毎フレーム描画（画像読み込み状況に応じて）
            this.showStartScreen();
            return;
        }
        
        if (this.state === GAME_STATES.NAME_INPUT) {
            // ニックネーム入力画面（HTML要素で表示）
            return;
        }
        
        if (this.state === GAME_STATES.RANKING) {
            // ランキング画面を毎フレーム描画
            this.showRanking();
            return;
        }
        
        if (this.state === GAME_STATES.GAME_OVER) {
            // ゲームオーバー画面は gameOver() で既に描画済みなので何もしない
            return;
        }
        
        // 画面クリア（黒背景）
        this.ctx.fillStyle = '#000';
        this.ctx.fillRect(0, 0, GAME_CONFIG.CANVAS_WIDTH, GAME_CONFIG.CANVAS_HEIGHT);
        
        if (this.state === GAME_STATES.PLAYING) {
            // 星空背景を描画
            this.renderStars(this.ctx);
            
            // プレイヤー描画
            if (this.player) {
                this.player.render(this.ctx);
            }
            
            // ミサイル描画
            this.missiles.forEach(missile => missile.render(this.ctx));
            
            // 敵ミサイル描画
            this.enemyMissiles.forEach(missile => missile.render(this.ctx));
            
            // 敵描画
            this.enemies.forEach(enemy => enemy.render(this.ctx));
        }
    }
    
    updateUI() {
        document.getElementById('score').textContent = `スコア: ${this.score}`;
        document.getElementById('lives').textContent = `ライフ: ${this.lives}`;
    }
    
    gameLoop() {
        this.update();
        this.render();
        requestAnimationFrame(() => this.gameLoop());
    }
}

// プレイヤークラス
class Player {
    constructor(x, y, imageManager) {
        this.x = x;
        this.y = y;
        this.width = 40;
        this.height = 30;
        this.speed = GAME_CONFIG.PLAYER_SPEED;
        this.lastFired = 0;
        this.fireRate = 200; // ミリ秒
        this.imageManager = imageManager;
        
        // Translate効果用
        this.isReversed = false;
        this.reverseEndTime = 0;
    }
    
    update(keys) {
        // Translate効果の時間チェック
        if (this.isReversed && Date.now() > this.reverseEndTime) {
            this.isReversed = false;
            console.log('EC2が正位置に戻りました');
        }
        
        // 左右移動
        if (keys['ArrowLeft'] && this.x > GAME_CONFIG.MARGIN) {
            this.x -= this.speed;
        }
        if (keys['ArrowRight'] && this.x < GAME_CONFIG.CANVAS_WIDTH - GAME_CONFIG.MARGIN - this.width) {
            this.x += this.speed;
        }
    }
    
    canFire() {
        return Date.now() - this.lastFired > this.fireRate;
    }
    
    // Translate効果を適用
    applyTranslateEffect() {
        this.isReversed = true;
        this.reverseEndTime = Date.now() + 5000; // 5秒間
        console.log('EC2が反転しました！5秒間下向きミサイルのみ');
    }
    
    render(ctx) {
        const ec2Image = this.imageManager.get('ec2');
        
        ctx.save(); // 現在の描画状態を保存
        
        if (this.isReversed) {
            // 反転描画
            ctx.translate(this.x + this.width / 2, this.y + this.height / 2);
            ctx.rotate(Math.PI); // 180度回転
            ctx.translate(-this.width / 2, -this.height / 2);
        }
        
        if (ec2Image && ec2Image.complete) {
            // EC2アイコンを描画
            if (this.isReversed) {
                ctx.drawImage(ec2Image, 0, 0, this.width, this.height);
            } else {
                ctx.drawImage(ec2Image, this.x, this.y, this.width, this.height);
            }
        } else {
            // フォールバック：四角形で描画
            const drawX = this.isReversed ? 0 : this.x;
            const drawY = this.isReversed ? 0 : this.y;
            
            ctx.fillStyle = this.isReversed ? '#ff6600' : '#ff9900';
            ctx.fillRect(drawX, drawY, this.width, this.height);
            
            ctx.fillStyle = '#fff';
            ctx.font = '12px Courier New';
            ctx.textAlign = 'center';
            ctx.fillText('EC2', drawX + this.width / 2, drawY + this.height / 2 + 4);
        }
        
        ctx.restore(); // 描画状態を復元
        
        // 反転中は警告表示
        if (this.isReversed) {
            const remainingTime = Math.ceil((this.reverseEndTime - Date.now()) / 1000);
            ctx.fillStyle = '#ff0000';
            ctx.font = '14px Courier New';
            ctx.textAlign = 'center';
            ctx.fillText(`REVERSED: ${remainingTime}s`, this.x + this.width / 2, this.y - 10);
        }
    }
}

// 敵ミサイルクラス
class EnemyMissile {
    constructor(x, y, direction) {
        this.x = x;
        this.y = y;
        this.width = 4;
        this.height = 10;
        this.speed = GAME_CONFIG.MISSILE_SPEED * direction;
    }
    
    update() {
        this.y += this.speed;
    }
    
    render(ctx) {
        ctx.fillStyle = '#ff0000'; // 赤色で敵ミサイルを区別
        ctx.fillRect(this.x, this.y, this.width, this.height);
    }
}

// プレイヤーミサイルクラス
class Missile {
    constructor(x, y, direction) {
        this.x = x;
        this.y = y;
        this.width = 4;
        this.height = 10;
        this.speed = GAME_CONFIG.MISSILE_SPEED * direction;
    }
    
    update() {
        this.y += this.speed;
    }
    
    render(ctx) {
        ctx.fillStyle = '#00ff00'; // 緑色でプレイヤーミサイル
        ctx.fillRect(this.x, this.y, this.width, this.height);
    }
}

// 敵クラス
class Enemy {
    constructor(x, y, type, imageManager) {
        this.x = x;
        this.y = y;
        this.type = type;
        this.speed = GAME_CONFIG.ENEMY_SPEED;
        this.direction = 1;
        this.imageManager = imageManager;
        
        // 敵タイプ別のサイズとライフ設定
        if (type === 'azure') {
            this.width = 60;  // 2倍サイズ
            this.height = 40; // 2倍サイズ
        } else {
            this.width = 30;
            this.height = 20;
        }
        
        this.maxLife = this.getMaxLife(type);
        this.life = this.maxLife;
        
        // Azure専用の回復システム
        if (type === 'azure') {
            this.lastHealTime = Date.now();
            this.healInterval = 2000; // 2秒ごと
        }
        
        // Firewall専用のバリアシステム
        if (type === 'firewall') {
            this.barrierActive = false;
            this.barrierLife = 0;
            this.maxBarrierLife = 5;
            this.barrierBounds = null; // バリアの境界
        }
        
        // Bot専用のミサイルシステム
        if (type === 'bot') {
            this.lastFired = 0;
            this.fireRate = 2000; // 2秒ごと
            this.baseSpeed = GAME_CONFIG.ENEMY_SPEED; // 基本スピード保存
        }
    }
    
    getMaxLife(type) {
        switch (type) {
            case 'azure': return 20;
            case 'translate': return 2;
            case 'bot': return 3;
            case 'kubernetes': return 2;
            case 'firewall': return 5;
            case 'bicep': return 1;
            default: return 1;
        }
    }
    
    takeDamage(damage = 1) {
        const oldLife = this.life;
        this.life -= damage;
        
        // Botのスピードアップ処理
        if (this.type === 'bot' && this.life < oldLife) {
            const damageCount = this.maxLife - this.life;
            this.speed = this.baseSpeed * Math.pow(2, damageCount); // 2倍ずつアップ
            console.log(`Bot被弾！スピード: ${this.speed.toFixed(2)} (${damageCount}回被弾)`);
        }
        
        return this.life <= 0; // 撃破されたかどうかを返す
    }
    
    // Firewallのバリアにダメージを与える
    damageBarrier(damage = 1) {
        if (this.barrierActive) {
            this.barrierLife -= damage;
            if (this.barrierLife <= 0) {
                this.barrierActive = false;
                this.barrierBounds = null; // バリア境界をクリア
                console.log('Firewallのバリアが破壊されました！');
            }
            return true; // バリアがダメージを受けた
        }
        return false; // バリアがない
    }
    
    // バリアを発動
    activateBarrier() {
        if (this.type === 'firewall' && !this.barrierActive) {
            this.barrierActive = true;
            this.barrierLife = this.maxBarrierLife;
            console.log('Firewallがバリアを発動！');
        }
    }
    
    update() {
        // Azure専用の回復処理
        if (this.type === 'azure' && this.life < this.maxLife) {
            const now = Date.now();
            if (now - this.lastHealTime >= this.healInterval) {
                this.life = Math.min(this.life + 1, this.maxLife);
                this.lastHealTime = now;
                console.log(`Azure回復！現在ライフ: ${this.life}/${this.maxLife}`);
            }
        }
        
        // Azureは移動しない（最上部に固定）
        if (this.type === 'azure') {
            return;
        }
        
        // Bot専用のミサイル発射
        if (this.type === 'bot') {
            const now = Date.now();
            if (now - this.lastFired >= this.fireRate) {
                this.fireMissile();
                this.lastFired = now;
            }
        }
        
        // 基本的な左右移動（Firewallも移動する）
        this.x += this.speed * this.direction;
        
        // 画面端で方向転換と下移動
        if (this.x <= GAME_CONFIG.MARGIN || this.x >= GAME_CONFIG.CANVAS_WIDTH - GAME_CONFIG.MARGIN - this.width) {
            this.direction *= -1;
            this.y += 20;
        }
    }
    
    // Botのミサイル発射
    fireMissile() {
        // ゲームインスタンスへの参照が必要なので、グローバル変数を使用
        if (window.gameInstance && window.gameInstance.player) {
            const missileX = this.x + this.width / 2;
            const missileY = this.y + this.height;
            
            // プレイヤーに向けてミサイル発射
            const missile = new EnemyMissile(missileX, missileY, 1); // 下向き
            window.gameInstance.enemyMissiles.push(missile);
            
            console.log('Botがミサイル発射！');
        }
    }
    
    render(ctx) {
        const image = this.imageManager.get(this.type);
        
        if (image && image.complete) {
            // アイコンを描画
            ctx.drawImage(image, this.x, this.y, this.width, this.height);
            
            // kubernetesの場合は識別用のマーク追加
            if (this.type === 'kubernetes') {
                if (this.isRevived) {
                    // 復活したKubernetesは赤いマーク
                    ctx.fillStyle = '#ff0000';
                    ctx.fillRect(this.x + this.width - 8, this.y, 6, 6);
                } else {
                    // 通常のKubernetesは緑のマーク
                    ctx.fillStyle = '#00ff00';
                    ctx.fillRect(this.x + this.width - 8, this.y, 6, 6);
                }
            }
            
            // Azureの場合は特別な表示
            if (this.type === 'azure') {
                // ボスオーラ効果
                ctx.strokeStyle = '#0078d4';
                ctx.lineWidth = 2;
                ctx.strokeRect(this.x - 2, this.y - 2, this.width + 4, this.height + 4);
            }
            
            // Firewallのバリア表示
            if (this.type === 'firewall' && this.barrierActive) {
                this.renderBarrier(ctx);
            }
        } else {
            // フォールバック：四角形で描画
            let color = '#0066cc';
            if (this.type === 'kubernetes') {
                color = this.isRevived ? '#ff326c' : '#326ce5';
            } else if (this.type === 'azure') {
                color = '#0078d4';
            } else if (this.type === 'firewall') {
                color = this.barrierActive ? '#ff6600' : '#666666';
            }
            
            ctx.fillStyle = color;
            ctx.fillRect(this.x, this.y, this.width, this.height);
            
            ctx.fillStyle = '#fff';
            ctx.font = this.type === 'azure' ? '12px Courier New' : '8px Courier New';
            ctx.textAlign = 'center';
            let text = this.type;
            if (this.type === 'kubernetes') {
                text = this.isRevived ? 'K8s+' : 'K8s';
            } else if (this.type === 'firewall') {
                text = 'FW';
            }
            ctx.fillText(text, this.x + this.width / 2, this.y + this.height / 2 + 3);
            
            // Firewallのバリア表示
            if (this.type === 'firewall' && this.barrierActive) {
                this.renderBarrier(ctx);
            }
        }
        
        // ライフバーを表示（Azureは常に表示）
        if (this.life < this.maxLife || this.type === 'azure') {
            this.renderLifeBar(ctx);
        }
    }
    
    renderBarrier(ctx) {
        // バリアの視覚効果（画面幅いっぱい）
        const barrierWidth = GAME_CONFIG.CANVAS_WIDTH - 2 * GAME_CONFIG.MARGIN;
        const barrierHeight = 60;
        const barrierX = GAME_CONFIG.MARGIN;
        const barrierY = this.y - 10;
        
        // バリアの半透明背景
        ctx.fillStyle = 'rgba(0, 255, 255, 0.1)';
        ctx.fillRect(barrierX, barrierY, barrierWidth, barrierHeight);
        
        // バリアの枠線
        ctx.strokeStyle = '#00ffff';
        ctx.lineWidth = 3;
        ctx.setLineDash([5, 5]); // 点線
        ctx.strokeRect(barrierX, barrierY, barrierWidth, barrierHeight);
        ctx.setLineDash([]); // 点線をリセット
        
        // バリアのライフ表示
        ctx.fillStyle = '#00ffff';
        ctx.font = '14px Courier New';
        ctx.textAlign = 'center';
        ctx.fillText(`FIREWALL BARRIER: ${this.barrierLife}/${this.maxBarrierLife}`, 
                    GAME_CONFIG.CANVAS_WIDTH / 2, barrierY - 5);
        
        // バリアの境界を保存（当たり判定用）
        this.barrierBounds = {
            x: barrierX,
            y: barrierY,
            width: barrierWidth,
            height: barrierHeight
        };
    }
    
    renderLifeBar(ctx) {
        const barWidth = this.width;
        const barHeight = this.type === 'azure' ? 6 : 4; // Azureは太いライフバー
        const barX = this.x;
        const barY = this.y - (this.type === 'azure' ? 12 : 8);
        
        // 背景（赤）
        ctx.fillStyle = '#ff0000';
        ctx.fillRect(barX, barY, barWidth, barHeight);
        
        // ライフ（緑）
        const lifeWidth = (this.life / this.maxLife) * barWidth;
        ctx.fillStyle = '#00ff00';
        ctx.fillRect(barX, barY, lifeWidth, barHeight);
        
        // 枠線
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = 1;
        ctx.strokeRect(barX, barY, barWidth, barHeight);
        
        // Azureの場合はライフ数値も表示
        if (this.type === 'azure') {
            ctx.fillStyle = '#ffffff';
            ctx.font = '12px Courier New';
            ctx.textAlign = 'center';
            ctx.fillText(`${this.life}/${this.maxLife}`, this.x + this.width / 2, barY - 5);
        }
    }
}

// ゲーム開始
console.log('ゲームを初期化中...');
try {
    const game = new Game();
    console.log('ゲーム初期化完了');
} catch (error) {
    console.error('ゲーム初期化エラー:', error);
}