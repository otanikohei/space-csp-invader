// ゲーム設定
const GAME_CONFIG = {
    CANVAS_WIDTH: 800,
    CANVAS_HEIGHT: 600,
    GRID_COLS: 15,
    GRID_ROWS: 26,
    MARGIN: 15,
    PLAYER_SPEED: 1.5,
    MISSILE_SPEED: 3,
    ENEMY_SPEED: 1.0
};

// ゲーム状態
const GAME_STATES = {
    START: 'start',
    NAME_INPUT: 'name_input',
    PLAYING: 'playing',
    GAME_OVER: 'game_over',
    RANKING: 'ranking'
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
        this.rankings.sort((a, b) => b.score - a.score);
        this.rankings = this.rankings.slice(0, 10);
        this.saveRankings();
        
        return this.rankings.findIndex(r => r === entry) + 1;
    }
    
    getRankings() {
        return this.rankings;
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
    
    getImage(key) {
        return this.images[key];
    }
    
    isLoaded() {
        return this.loadedCount === this.totalImages;
    }
}

// 爆発エフェクトクラス
class ExplosionEffect {
    constructor(x, y) {
        this.x = x;
        this.y = y;
        this.particles = [];
        this.duration = 2000; // 2秒間
        this.startTime = Date.now();
        this.isActive = true;
        
        // 爆発パーティクルを生成
        this.createParticles();
    }
    
    createParticles() {
        const particleCount = 20;
        for (let i = 0; i < particleCount; i++) {
            this.particles.push({
                x: this.x,
                y: this.y,
                vx: (Math.random() - 0.5) * 8, // 横方向の速度
                vy: (Math.random() - 0.5) * 8, // 縦方向の速度
                size: Math.random() * 6 + 2,   // サイズ
                life: 1.0,                     // 生存時間（1.0から0.0へ）
                color: this.getRandomColor()
            });
        }
    }
    
    getRandomColor() {
        const colors = ['#ff4444', '#ff8844', '#ffff44', '#ff6600', '#ff0000'];
        return colors[Math.floor(Math.random() * colors.length)];
    }
    
    update() {
        const elapsed = Date.now() - this.startTime;
        const progress = elapsed / this.duration;
        
        if (progress >= 1.0) {
            this.isActive = false;
            return;
        }
        
        // パーティクルを更新
        this.particles.forEach(particle => {
            particle.x += particle.vx;
            particle.y += particle.vy;
            particle.vy += 0.2; // 重力効果
            particle.life = 1.0 - progress; // 時間経過で透明に
            particle.size *= 0.98; // 徐々に小さく
        });
    }
    
    render(ctx) {
        if (!this.isActive) return;
        
        this.particles.forEach(particle => {
            if (particle.life > 0) {
                ctx.save();
                ctx.globalAlpha = particle.life;
                ctx.fillStyle = particle.color;
                ctx.beginPath();
                ctx.arc(particle.x, particle.y, particle.size, 0, Math.PI * 2);
                ctx.fill();
                ctx.restore();
            }
        });
        
        // 中心の爆発フラッシュ
        const elapsed = Date.now() - this.startTime;
        if (elapsed < 300) { // 最初の300msは強い光
            ctx.save();
            ctx.globalAlpha = 0.8 * (1 - elapsed / 300);
            ctx.fillStyle = '#ffffff';
            ctx.beginPath();
            ctx.arc(this.x, this.y, 30 * (elapsed / 300), 0, Math.PI * 2);
            ctx.fill();
            ctx.restore();
        }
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
        ctx.fillStyle = '#00ff00';
        ctx.fillRect(this.x, this.y, this.width, this.height);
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
        ctx.fillStyle = '#ff0000';
        ctx.fillRect(this.x, this.y, this.width, this.height);
    }
}

// Bicepクラス（特殊敵）
class Bicep {
    constructor(x, y, imageManager) {
        this.x = x;
        this.y = y;
        this.width = GAME_CONFIG.ENEMY_SIZE;
        this.height = GAME_CONFIG.ENEMY_SIZE;
        this.type = 'bicep';
        this.life = 3;
        this.maxLife = 3;
        this.imageManager = imageManager;
        this.speed = 1;
        this.direction = 1;
        this.lastMoveTime = Date.now();
        this.moveInterval = 2000; // 2秒ごとに移動
        this.isEvading = false;
        this.evadeStartTime = 0;
        this.evadeDuration = 1000; // 1秒間回避
        this.originalY = y;
    }
    
    update(missiles) {
        const currentTime = Date.now();
        
        // ミサイル回避チェック
        this.checkForIncomingMissiles(missiles);
        
        // 回避行動中の処理
        if (this.isEvading) {
            if (currentTime - this.evadeStartTime > this.evadeDuration) {
                this.isEvading = false;
                this.y = this.originalY; // 元の位置に戻る
            } else {
                // 回避中は上下に素早く移動
                const evadeOffset = Math.sin((currentTime - this.evadeStartTime) * 0.01) * 20;
                this.y = this.originalY + evadeOffset;
                return; // 回避中は通常の移動をしない
            }
        }
        
        // 通常の左右移動（2秒ごと）
        if (currentTime - this.lastMoveTime > this.moveInterval) {
            this.x += this.direction * this.speed * 30; // 大きく移動
            
            // 画面端で方向転換
            if (this.x <= 15 || this.x >= GAME_CONFIG.CANVAS_WIDTH - 15 - this.width) {
                this.direction *= -1;
                this.y += 20; // 下に移動
            }
            
            this.lastMoveTime = currentTime;
        }
    }
    
    checkForIncomingMissiles(missiles) {
        if (this.isEvading) return;
        
        // 自分の近くにミサイルがあるかチェック
        for (let missile of missiles) {
            const distance = Math.sqrt(
                Math.pow(missile.x - this.x, 2) + 
                Math.pow(missile.y - this.y, 2)
            );
            
            // ミサイルが50ピクセル以内に近づいたら回避開始
            if (distance < 50 && missile.y > this.y) {
                this.startEvasion();
                break;
            }
        }
    }
    
    startEvasion() {
        this.isEvading = true;
        this.evadeStartTime = Date.now();
        console.log('Bicep回避開始');
    }
    
    takeDamage() {
        this.life--;
        console.log(`Bicepにダメージ。残りライフ: ${this.life}`);
        return this.life <= 0;
    }
    
    render(ctx) {
        const image = this.imageManager.getImage('bicep');
        if (image) {
            // 回避中は点滅効果
            if (this.isEvading && Math.floor(Date.now() / 100) % 2 === 0) {
                ctx.globalAlpha = 0.5;
            }
            ctx.drawImage(image, this.x, this.y, this.width, this.height);
            ctx.globalAlpha = 1.0;
        } else {
            // フォールバック描画
            ctx.fillStyle = this.isEvading ? '#ffff00' : '#800080';
            ctx.fillRect(this.x, this.y, this.width, this.height);
        }
        
        // ライフバー表示
        const barWidth = this.width;
        const barHeight = 4;
        const lifeRatio = this.life / this.maxLife;
        
        ctx.fillStyle = '#ff0000';
        ctx.fillRect(this.x, this.y - 8, barWidth, barHeight);
        ctx.fillStyle = '#00ff00';
        ctx.fillRect(this.x, this.y - 8, barWidth * lifeRatio, barHeight);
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
        this.fireRate = 200;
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
    
    applyTranslateEffect() {
        this.isReversed = true;
        this.reverseEndTime = Date.now() + 5000;
        console.log('EC2が反転しました！5秒間下向きミサイルのみ');
    }
    
    render(ctx) {
        const ec2Image = this.imageManager.get('ec2');
        
        ctx.save();
        
        if (this.isReversed) {
            ctx.translate(this.x + this.width / 2, this.y + this.height / 2);
            ctx.rotate(Math.PI);
            ctx.translate(-this.width / 2, -this.height / 2);
        }
        
        if (ec2Image && ec2Image.complete) {
            if (this.isReversed) {
                ctx.drawImage(ec2Image, 0, 0, this.width, this.height);
            } else {
                ctx.drawImage(ec2Image, this.x, this.y, this.width, this.height);
            }
        } else {
            const drawX = this.isReversed ? 0 : this.x;
            const drawY = this.isReversed ? 0 : this.y;
            
            ctx.fillStyle = this.isReversed ? '#ff6600' : '#ff9900';
            ctx.fillRect(drawX, drawY, this.width, this.height);
            
            ctx.fillStyle = '#fff';
            ctx.font = '12px Courier New';
            ctx.textAlign = 'center';
            ctx.fillText('EC2', drawX + this.width / 2, drawY + this.height / 2 + 4);
        }
        
        ctx.restore();
        
        if (this.isReversed) {
            const remainingTime = Math.ceil((this.reverseEndTime - Date.now()) / 1000);
            ctx.fillStyle = '#ff0000';
            ctx.font = '14px Courier New';
            ctx.textAlign = 'center';
            ctx.fillText(`REVERSED: ${remainingTime}s`, this.x + this.width / 2, this.y - 10);
        }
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
        
        if (type === 'azure') {
            this.width = 60;
            this.height = 40;
        } else {
            this.width = 30;
            this.height = 20;
        }
        
        this.maxLife = this.getMaxLife(type);
        this.life = this.maxLife;
        
        if (type === 'azure') {
            this.lastHealTime = Date.now();
            this.healInterval = 2000;
        }
        
        if (type === 'firewall') {
            this.barrierActive = false;
            this.barrierLife = 0;
            this.maxBarrierLife = 5;
            this.barrierBounds = null;
        }
        
        if (type === 'bot') {
            this.lastFired = 0;
            this.fireRate = 2000;
            this.baseSpeed = GAME_CONFIG.ENEMY_SPEED;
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
        
        if (this.type === 'bot' && this.life < oldLife) {
            const damageCount = this.maxLife - this.life;
            this.speed = this.baseSpeed * Math.pow(2, damageCount);
            console.log(`Bot被弾！スピード: ${this.speed.toFixed(2)} (${damageCount}回被弾)`);
        }
        
        return this.life <= 0;
    }
    
    damageBarrier(damage = 1) {
        if (this.barrierActive) {
            this.barrierLife -= damage;
            if (this.barrierLife <= 0) {
                this.barrierActive = false;
                this.barrierBounds = null;
                console.log('Firewallのバリアが破壊されました！');
            }
            return true;
        }
        return false;
    }
    
    activateBarrier() {
        if (this.type === 'firewall' && !this.barrierActive) {
            this.barrierActive = true;
            this.barrierLife = this.maxBarrierLife;
            console.log('Firewallがバリアを発動！');
        }
    }
    
    update() {
        if (this.type === 'azure' && this.life < this.maxLife) {
            const now = Date.now();
            if (now - this.lastHealTime >= this.healInterval) {
                this.life = Math.min(this.life + 1, this.maxLife);
                this.lastHealTime = now;
                console.log(`Azure回復！現在ライフ: ${this.life}/${this.maxLife}`);
            }
        }
        
        if (this.type === 'azure') {
            return;
        }
        
        if (this.type === 'bot') {
            const now = Date.now();
            if (now - this.lastFired >= this.fireRate) {
                this.fireMissile();
                this.lastFired = now;
            }
        }
        
        this.x += this.speed * this.direction;
        
        if (this.x <= GAME_CONFIG.MARGIN || this.x >= GAME_CONFIG.CANVAS_WIDTH - GAME_CONFIG.MARGIN - this.width) {
            this.direction *= -1;
            this.y += 20;
        }
    }
    
    fireMissile() {
        if (window.gameInstance && window.gameInstance.player) {
            const missileX = this.x + this.width / 2;
            const missileY = this.y + this.height;
            
            const missile = new EnemyMissile(missileX, missileY, 1);
            window.gameInstance.enemyMissiles.push(missile);
            
            console.log('Botがミサイル発射！');
        }
    }
    
    render(ctx) {
        const image = this.imageManager.get(this.type);
        
        if (image && image.complete) {
            ctx.drawImage(image, this.x, this.y, this.width, this.height);
            
            if (this.type === 'kubernetes') {
                if (this.isRevived) {
                    ctx.fillStyle = '#ff0000';
                    ctx.fillRect(this.x + this.width - 8, this.y, 6, 6);
                } else {
                    ctx.fillStyle = '#00ff00';
                    ctx.fillRect(this.x + this.width - 8, this.y, 6, 6);
                }
            }
            
            if (this.type === 'azure') {
                ctx.strokeStyle = '#0078d4';
                ctx.lineWidth = 2;
                ctx.strokeRect(this.x - 2, this.y - 2, this.width + 4, this.height + 4);
            }
            
            if (this.type === 'firewall' && this.barrierActive) {
                this.renderBarrier(ctx);
            }
        } else {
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
            
            if (this.type === 'firewall' && this.barrierActive) {
                this.renderBarrier(ctx);
            }
        }
        
        if (this.life < this.maxLife || this.type === 'azure') {
            this.renderLifeBar(ctx);
        }
    }
    
    renderBarrier(ctx) {
        const barrierWidth = GAME_CONFIG.CANVAS_WIDTH - 2 * GAME_CONFIG.MARGIN;
        const barrierHeight = 60;
        const barrierX = GAME_CONFIG.MARGIN;
        const barrierY = this.y - 10;
        
        ctx.fillStyle = 'rgba(0, 255, 255, 0.1)';
        ctx.fillRect(barrierX, barrierY, barrierWidth, barrierHeight);
        
        ctx.strokeStyle = '#00ffff';
        ctx.lineWidth = 3;
        ctx.setLineDash([5, 5]);
        ctx.strokeRect(barrierX, barrierY, barrierWidth, barrierHeight);
        ctx.setLineDash([]);
        
        ctx.fillStyle = '#00ffff';
        ctx.font = '14px Courier New';
        ctx.textAlign = 'center';
        ctx.fillText(`FIREWALL BARRIER: ${this.barrierLife}/${this.maxBarrierLife}`, 
                    GAME_CONFIG.CANVAS_WIDTH / 2, barrierY - 5);
        
        this.barrierBounds = {
            x: barrierX,
            y: barrierY,
            width: barrierWidth,
            height: barrierHeight
        };
    }
    
    renderLifeBar(ctx) {
        const barWidth = this.width;
        const barHeight = this.type === 'azure' ? 6 : 4;
        const barX = this.x;
        const barY = this.y - (this.type === 'azure' ? 12 : 8);
        
        ctx.fillStyle = '#ff0000';
        ctx.fillRect(barX, barY, barWidth, barHeight);
        
        const lifeWidth = (this.life / this.maxLife) * barWidth;
        ctx.fillStyle = '#00ff00';
        ctx.fillRect(barX, barY, lifeWidth, barHeight);
        
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = 1;
        ctx.strokeRect(barX, barY, barWidth, barHeight);
        
        if (this.type === 'azure') {
            ctx.fillStyle = '#ffffff';
            ctx.font = '12px Courier New';
            ctx.textAlign = 'center';
            ctx.fillText(`${this.life}/${this.maxLife}`, this.x + this.width / 2, barY - 5);
        }
    }
}
// Gameクラス
class Game {
    constructor() {
        console.log('Gameクラス初期化開始');
        this.canvas = document.getElementById('gameCanvas');
        this.ctx = this.canvas.getContext('2d');
        this.state = GAME_STATES.START;
        this.score = 0;
        this.lives = 3;
        this.playerName = '';
        
        this.rankingManager = new RankingManager();
        this.imageManager = new ImageManager();
        
        this.player = null;
        this.missiles = [];
        this.enemies = [];
        this.enemyMissiles = [];
        this.biceps = []; // Bicep敵の配列
        this.explosions = []; // 爆発エフェクトの配列
        
        this.keys = {};
        
        // 爆発アニメーション関連
        this.isExploding = false;
        this.explosionStartTime = 0;
        this.slowMotionFactor = 1.0; // 1.0 = 通常速度, 0.3 = スローモーション
        this.invadingEnemy = null; // 侵入した敵
        
        // Bicep関連の変数
        this.gameStartTime = 0;
        this.lastBicepSpawnTime = 0;
        this.bicepSpawnInterval = 30000; // 30秒
        this.playerPowerUp = false; // 4連ミサイルパワーアップ
        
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
        this.setupEventListeners();
        this.state = GAME_STATES.START;
        this.gameLoop();
    }
    
    setupEventListeners() {
        // グローバルキーボードイベントリスナー（ゲーム中のみ）
        this.globalKeydownHandler = (e) => {
            // ニックネーム入力中は無視
            if (this.state === GAME_STATES.NAME_INPUT) return;
            
            this.keys[e.code] = true;
            
            if (e.code === 'Space') {
                e.preventDefault();
                // 連射はupdate()で処理するため、ここでは何もしない
            }
        };
        
        this.globalKeyupHandler = (e) => {
            // ニックネーム入力中は無視
            if (this.state === GAME_STATES.NAME_INPUT) return;
            
            this.keys[e.code] = false;
        };
        
        document.addEventListener('keydown', this.globalKeydownHandler);
        document.addEventListener('keyup', this.globalKeyupHandler);
    }
    
    showStartScreen() {
        this.ctx.fillStyle = '#000';
        this.ctx.fillRect(0, 0, GAME_CONFIG.CANVAS_WIDTH, GAME_CONFIG.CANVAS_HEIGHT);
        
        if (!this.stars) {
            this.initStars();
        }
        this.renderStars(this.ctx);
        
        if (!this.imageManager.isLoaded()) {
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
        this.nameInputText = '';
        this.nameInputActive = true;
        
        // 既存のイベントリスナーをクリーンアップ
        this.cleanupAllEventListeners();
        
        // Canvas上でのボタン位置を定義
        this.nameInputButtons = {
            startBtn: {
                x: GAME_CONFIG.CANVAS_WIDTH / 2 - 120,
                y: 350,
                width: 100,
                height: 40,
                text: 'ゲーム開始'
            },
            backBtn: {
                x: GAME_CONFIG.CANVAS_WIDTH / 2 + 20,
                y: 350,
                width: 100,
                height: 40,
                text: '戻る'
            }
        };
        
        // マウスクリックイベントリスナーを追加
        this.nameInputClickHandler = this.handleNameInputClick.bind(this);
        this.nameInputKeydownHandler = this.handleNameInputKeydown.bind(this);
        
        this.canvas.addEventListener('click', this.nameInputClickHandler);
        
        // キーボードイベントリスナーを追加（ニックネーム入力専用）
        document.addEventListener('keydown', this.nameInputKeydownHandler);
    }
    
    cleanupAllEventListeners() {
        // 既存のすべてのイベントリスナーを削除
        if (this.nameInputClickHandler) {
            this.canvas.removeEventListener('click', this.nameInputClickHandler);
        }
        if (this.nameInputKeydownHandler) {
            document.removeEventListener('keydown', this.nameInputKeydownHandler);
        }
        if (this.globalKeydownHandler) {
            document.removeEventListener('keydown', this.globalKeydownHandler);
        }
        if (this.globalKeyupHandler) {
            document.removeEventListener('keyup', this.globalKeyupHandler);
        }
    }
    
    handleNameInputClick(e) {
        if (this.state !== GAME_STATES.NAME_INPUT) return;
        
        const rect = this.canvas.getBoundingClientRect();
        const x = e.clientX - rect.left;
        const y = e.clientY - rect.top;
        
        console.log('クリック位置:', x, y);
        
        // ゲーム開始ボタンのクリック判定
        const startBtn = this.nameInputButtons.startBtn;
        if (x >= startBtn.x && x <= startBtn.x + startBtn.width &&
            y >= startBtn.y && y <= startBtn.y + startBtn.height) {
            console.log('ゲーム開始ボタンがクリックされました');
            this.playerName = this.nameInputText.trim() || 'Anonymous';
            this.cleanupNameInput();
            this.startGame();
            return;
        }
        
        // 戻るボタンのクリック判定
        const backBtn = this.nameInputButtons.backBtn;
        if (x >= backBtn.x && x <= backBtn.x + backBtn.width &&
            y >= backBtn.y && y <= backBtn.y + backBtn.height) {
            console.log('戻るボタンがクリックされました');
            this.cleanupNameInput();
            this.state = GAME_STATES.START;
            return;
        }
    }
    
    handleNameInputKeydown(e) {
        if (this.state !== GAME_STATES.NAME_INPUT) return;
        
        // キーリピートを防ぐ
        if (e.repeat) return;
        
        if (e.code === 'Enter') {
            console.log('Enterキーが押されました');
            this.playerName = this.nameInputText.trim() || 'Anonymous';
            this.cleanupNameInput();
            this.startGame();
        } else if (e.code === 'Escape') {
            console.log('Escapeキーが押されました');
            this.cleanupNameInput();
            this.state = GAME_STATES.START;
        } else if (e.code === 'Backspace') {
            e.preventDefault();
            this.nameInputText = this.nameInputText.slice(0, -1);
        } else if (e.key.length === 1 && this.nameInputText.length < 10) {
            // 文字入力（英数字、ひらがな、カタカナ、漢字など）
            e.preventDefault();
            this.nameInputText += e.key;
        }
    }
    
    cleanupNameInput() {
        this.nameInputActive = false;
        this.canvas.removeEventListener('click', this.nameInputClickHandler);
        document.removeEventListener('keydown', this.nameInputKeydownHandler);
        
        // グローバルイベントリスナーを再設定
        this.setupEventListeners();
    }
    
    renderNameInput() {
        // 背景を黒で塗りつぶし
        this.ctx.fillStyle = '#000';
        this.ctx.fillRect(0, 0, GAME_CONFIG.CANVAS_WIDTH, GAME_CONFIG.CANVAS_HEIGHT);
        
        // 星を描画
        this.renderStars(this.ctx);
        
        // タイトル
        this.ctx.fillStyle = '#fff';
        this.ctx.font = '24px Courier New';
        this.ctx.textAlign = 'center';
        this.ctx.fillText('ニックネーム入力 (最大10文字)', GAME_CONFIG.CANVAS_WIDTH / 2, 200);
        
        // 入力フィールドの描画
        const inputX = GAME_CONFIG.CANVAS_WIDTH / 2 - 100;
        const inputY = 250;
        const inputWidth = 200;
        const inputHeight = 30;
        
        // 入力フィールドの枠
        this.ctx.strokeStyle = '#fff';
        this.ctx.lineWidth = 2;
        this.ctx.strokeRect(inputX, inputY, inputWidth, inputHeight);
        
        // 入力フィールドの背景
        this.ctx.fillStyle = '#000';
        this.ctx.fillRect(inputX + 2, inputY + 2, inputWidth - 4, inputHeight - 4);
        
        // 入力テキスト
        this.ctx.fillStyle = '#fff';
        this.ctx.font = '16px Courier New';
        this.ctx.textAlign = 'left';
        this.ctx.fillText(this.nameInputText, inputX + 10, inputY + 20);
        
        // カーソル（点滅）
        if (Math.floor(Date.now() / 500) % 2 === 0) {
            const textWidth = this.ctx.measureText(this.nameInputText).width;
            this.ctx.fillRect(inputX + 10 + textWidth, inputY + 5, 2, 20);
        }
        
        // ボタンの描画
        this.drawButton(this.nameInputButtons.startBtn);
        this.drawButton(this.nameInputButtons.backBtn);
    }
    
    drawButton(button) {
        // ボタンの背景
        this.ctx.fillStyle = '#000';
        this.ctx.fillRect(button.x, button.y, button.width, button.height);
        
        // ボタンの枠
        this.ctx.strokeStyle = '#fff';
        this.ctx.lineWidth = 2;
        this.ctx.strokeRect(button.x, button.y, button.width, button.height);
        
        // ボタンのテキスト
        this.ctx.fillStyle = '#fff';
        this.ctx.font = '14px Courier New';
        this.ctx.textAlign = 'center';
        this.ctx.fillText(button.text, button.x + button.width / 2, button.y + button.height / 2 + 5);
    }
    
    showRanking() {
        this.state = GAME_STATES.RANKING;
        
        this.ctx.fillStyle = '#000';
        this.ctx.fillRect(0, 0, GAME_CONFIG.CANVAS_WIDTH, GAME_CONFIG.CANVAS_HEIGHT);
        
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
                
                this.ctx.fillText(`${i + 1}.`, 150, y);
                this.ctx.fillText(rank.name, 200, y);
                this.ctx.textAlign = 'right';
                this.ctx.fillText(rank.score.toString(), 550, y);
                this.ctx.fillText(rank.date, 650, y);
                this.ctx.textAlign = 'left';
            }
        }
        
        this.ctx.textAlign = 'center';
        this.ctx.fillText('Escキーで戻る', GAME_CONFIG.CANVAS_WIDTH / 2, 500);
        
        const backHandler = (e) => {
            if (e.code === 'Escape') {
                document.removeEventListener('keydown', backHandler);
                this.state = GAME_STATES.START;
            }
        };
        document.addEventListener('keydown', backHandler);
    }
    
    startGame() {
        this.state = GAME_STATES.PLAYING;
        this.score = 0;
        this.lives = 3;
        
        this.kubernetesKilled = 0;
        
        this.lastScoreDecrease = Date.now();
        this.scoreDecreaseInterval = 1000;
        
        this.missiles = [];
        this.enemyMissiles = [];
        this.biceps = []; // Bicep配列を初期化
        this.explosions = []; // 爆発エフェクト配列を初期化
        
        // Bicep関連のタイマーを初期化
        this.gameStartTime = Date.now();
        this.lastBicepSpawnTime = Date.now();
        this.playerPowerUp = false;
        
        // 爆発アニメーション関連を初期化
        this.isExploding = false;
        this.explosionStartTime = 0;
        this.slowMotionFactor = 1.0;
        this.invadingEnemy = null;
        
        this.initStars();
        
        window.gameInstance = this;
        
        this.player = new Player(GAME_CONFIG.CANVAS_WIDTH / 2, GAME_CONFIG.CANVAS_HEIGHT - 50, this.imageManager);
        
        this.initEnemies();
        
        this.updateUI();
    }
    
    initStars() {
        this.stars = [];
        const numStars = 100;
        
        for (let i = 0; i < numStars; i++) {
            this.stars.push({
                x: Math.random() * GAME_CONFIG.CANVAS_WIDTH,
                y: Math.random() * GAME_CONFIG.CANVAS_HEIGHT,
                size: Math.random() * 2 + 1,
                brightness: Math.random() * 0.5 + 0.5
            });
        }
    }
    
    renderStars(ctx) {
        ctx.fillStyle = '#ffffff';
        this.stars.forEach(star => {
            ctx.globalAlpha = star.brightness;
            ctx.fillRect(star.x, star.y, star.size, star.size);
        });
        ctx.globalAlpha = 1.0;
    }
    
    updateStars() {
        this.stars.forEach(star => {
            if (Math.random() < 0.02) {
                star.brightness = Math.random() * 0.5 + 0.5;
            }
        });
    }
    
    initEnemies() {
        this.enemies = [];
        const enemyRows = 4;
        const enemyCols = 8;
        const enemySpacing = 60;
        const startX = 100;
        const startY = 150;
        
        const azureX = GAME_CONFIG.CANVAS_WIDTH / 2 - 30;
        const azureY = 50;
        const azure = new Enemy(azureX, azureY, 'azure', this.imageManager);
        this.enemies.push(azure);
        
        const firewallX = azureX + 15;
        const firewallY = azureY + 50;
        const firewall = new Enemy(firewallX, firewallY, 'firewall', this.imageManager);
        this.enemies.push(firewall);
        
        for (let row = 0; row < enemyRows; row++) {
            for (let col = 0; col < enemyCols; col++) {
                const x = startX + col * enemySpacing;
                const y = startY + row * enemySpacing;
                
                let type = 'kubernetes';
                
                if (row === 1 && col === 0) {
                    type = 'translate';
                } else if (row === 1 && col < 6) {
                    type = 'bot';
                }
                
                this.enemies.push(new Enemy(x, y, type, this.imageManager));
            }
        }
    }
    
    fireMissile() {
        if (this.player && this.player.canFire()) {
            if (this.player.isReversed) {
                this.missiles.push(new Missile(this.player.x + this.player.width / 2, this.player.y + this.player.height + 10, 1));
                console.log('下向きミサイル発射（無効）');
            } else {
                if (this.playerPowerUp) {
                    // 4連ミサイル（横に広がる）
                    const centerX = this.player.x + this.player.width / 2;
                    const missileY = this.player.y - 20;
                    
                    this.missiles.push(new Missile(centerX - 15, missileY, -1)); // 左
                    this.missiles.push(new Missile(centerX - 5, missileY, -1));  // 左中
                    this.missiles.push(new Missile(centerX + 5, missileY, -1));  // 右中
                    this.missiles.push(new Missile(centerX + 15, missileY, -1)); // 右
                    
                    console.log('4連ミサイル発射！');
                } else {
                    // 通常ミサイル
                    this.missiles.push(new Missile(this.player.x + this.player.width / 2, this.player.y - 20, -1));
                }
            }
            this.player.lastFired = Date.now();
        }
    }
    
    update() {
        if (this.state !== GAME_STATES.PLAYING) return;
        
        const now = Date.now();
        if (now - this.lastScoreDecrease >= this.scoreDecreaseInterval) {
            this.score = Math.max(0, this.score - 100);
            this.lastScoreDecrease = now;
            this.updateUI();
        }
        
        // スペースキー連射処理
        if (this.keys['Space'] && this.player && this.player.canFire()) {
            this.fireMissile();
        }
        
        // Bicepの出現チェック（30秒ごと）
        if (now - this.lastBicepSpawnTime >= this.bicepSpawnInterval) {
            this.spawnBicep();
            this.lastBicepSpawnTime = now;
        }
        
        this.updateStars();
        
        if (this.player) {
            this.player.update(this.keys);
        }
        
        this.missiles = this.missiles.filter(missile => {
            // スローモーション中は更新頻度を下げる
            if (!this.isExploding || Math.random() < this.slowMotionFactor) {
                missile.update();
            }
            return missile.y > 0 && missile.y < GAME_CONFIG.CANVAS_HEIGHT;
        });
        
        this.enemyMissiles = this.enemyMissiles.filter(missile => {
            // スローモーション中は更新頻度を下げる
            if (!this.isExploding || Math.random() < this.slowMotionFactor) {
                missile.update();
            }
            return missile.y > 0 && missile.y < GAME_CONFIG.CANVAS_HEIGHT;
        });
        
        // 敵の更新（スローモーション適用）
        this.enemies.forEach(enemy => {
            if (!this.isExploding || Math.random() < this.slowMotionFactor) {
                enemy.update();
            }
        });
        
        // Bicepの更新（スローモーション適用）
        this.biceps.forEach(bicep => {
            // スローモーション中は更新頻度を下げる
            if (!this.isExploding || Math.random() < this.slowMotionFactor) {
                bicep.update(this.missiles);
            }
        });
        
        // 爆発エフェクトの更新
        this.updateExplosions();
        
        this.checkCollisions();
        this.checkGameEnd();
    }
    
    spawnBicep() {
        // Azure以外の敵がいる場合のみ出現
        const nonAzureEnemies = this.enemies.filter(e => e.type !== 'azure');
        if (nonAzureEnemies.length === 0) {
            console.log('Bicep出現条件を満たしていません（敵がいない）');
            return;
        }
        
        // ランダムな位置に出現
        const spawnX = GAME_CONFIG.MARGIN + Math.random() * (GAME_CONFIG.CANVAS_WIDTH - 2 * GAME_CONFIG.MARGIN - GAME_CONFIG.ENEMY_SIZE);
        const spawnY = 100;
        
        const bicep = new Bicep(spawnX, spawnY, this.imageManager);
        this.biceps.push(bicep);
        
        console.log('Bicepが出現しました！');
    }
    
    checkCollisions() {
        for (let i = this.missiles.length - 1; i >= 0; i--) {
            const missile = this.missiles[i];
            
            if (missile.speed > 0) {
                continue;
            }
            
            const firewall = this.enemies.find(e => e.type === 'firewall');
            if (firewall && firewall.barrierActive && firewall.barrierBounds) {
                if (this.isCollidingWithBarrier(missile, firewall.barrierBounds)) {
                    this.missiles.splice(i, 1);
                    firewall.damageBarrier(1);
                    console.log(`バリアにヒット！残りライフ: ${firewall.barrierLife}`);
                    this.updateUI();
                    continue;
                }
            }
            
            // Bicepとの衝突判定
            for (let k = this.biceps.length - 1; k >= 0; k--) {
                const bicep = this.biceps[k];
                if (this.isColliding(missile, bicep)) {
                    this.missiles.splice(i, 1);
                    
                    const isDestroyed = bicep.takeDamage();
                    if (isDestroyed) {
                        this.biceps.splice(k, 1);
                        this.score += 500; // Bicep撃破ボーナス
                        this.playerPowerUp = true; // 4連ミサイルパワーアップ
                        console.log('Bicep撃破！4連ミサイルパワーアップ獲得！');
                        
                        // パワーアップ効果を30秒間継続
                        setTimeout(() => {
                            this.playerPowerUp = false;
                            console.log('パワーアップ効果終了');
                        }, 30000);
                    }
                    
                    this.updateUI();
                    break;
                }
            }
            
            for (let j = this.enemies.length - 1; j >= 0; j--) {
                const enemy = this.enemies[j];
                if (this.isColliding(missile, enemy)) {
                    this.missiles.splice(i, 1);
                    
                    if (enemy.type === 'translate') {
                        this.player.applyTranslateEffect();
                        
                        const isDestroyed = enemy.takeDamage(1);
                        if (isDestroyed) {
                            this.enemies.splice(j, 1);
                            this.score += this.getScoreForEnemy('translate');
                            console.log('Translate撃破！');
                        }
                    } else {
                        const isDestroyed = enemy.takeDamage(1);
                        
                        if (isDestroyed) {
                            const enemyType = enemy.type;
                            this.enemies.splice(j, 1);
                            
                            this.score += this.getScoreForEnemy(enemyType);
                            
                            if (enemyType === 'kubernetes') {
                                this.kubernetesKilled++;
                                console.log(`Kubernetes撃破数: ${this.kubernetesKilled}`);
                                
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
        
        for (let i = this.enemyMissiles.length - 1; i >= 0; i--) {
            const missile = this.enemyMissiles[i];
            if (this.player && this.isColliding(missile, this.player)) {
                this.enemyMissiles.splice(i, 1);
                console.log('EC2が敵ミサイルに被弾！爆発アニメーション開始');
                
                // 爆発エフェクトを開始
                this.startExplosionAnimation();
                return;
            }
        }
        
        this.checkFirewallBarrier();
    }
    
    isColliding(obj1, obj2) {
        return obj1.x < obj2.x + obj2.width &&
               obj1.x + obj1.width > obj2.x &&
               obj1.y < obj2.y + obj2.height &&
               obj1.y + obj1.height > obj2.y;
    }
    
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
    
    startExplosionAnimation() {
        if (this.isExploding) return; // 既に爆発中の場合は無視
        
        this.isExploding = true;
        this.explosionStartTime = Date.now();
        this.slowMotionFactor = 0.3; // スローモーション開始
        
        // プレイヤー位置に爆発エフェクトを作成
        if (this.player) {
            const explosion = new ExplosionEffect(
                this.player.x + this.player.width / 2,
                this.player.y + this.player.height / 2
            );
            this.explosions.push(explosion);
        }
        
        console.log('爆発アニメーション開始 - スローモーション有効');
        
        // 2秒後にゲームオーバー
        setTimeout(() => {
            this.slowMotionFactor = 1.0; // 通常速度に戻す
            this.gameOver(false);
        }, 2000);
    }
    
    updateExplosions() {
        // 爆発エフェクトを更新
        for (let i = this.explosions.length - 1; i >= 0; i--) {
            const explosion = this.explosions[i];
            explosion.update();
            
            if (!explosion.isActive) {
                this.explosions.splice(i, 1);
            }
        }
    }
    
    renderGlowingEnemy(enemy) {
        const elapsed = Date.now() - this.explosionStartTime;
        const pulseSpeed = 200; // パルスの速度（ms）
        const intensity = (Math.sin(elapsed / pulseSpeed * Math.PI) + 1) / 2; // 0-1の範囲でパルス
        
        // 赤い光のオーラを描画
        this.ctx.save();
        
        // 外側の光
        this.ctx.shadowColor = '#ff0000';
        this.ctx.shadowBlur = 20 + intensity * 10;
        this.ctx.globalAlpha = 0.8;
        
        // 敵の画像を取得
        const image = enemy.imageManager.getImage(enemy.type);
        if (image) {
            // 赤いフィルターを適用
            this.ctx.globalCompositeOperation = 'source-over';
            this.ctx.drawImage(image, enemy.x, enemy.y, enemy.width, enemy.height);
            
            // 赤いオーバーレイ
            this.ctx.globalCompositeOperation = 'multiply';
            this.ctx.fillStyle = `rgba(255, ${100 - intensity * 100}, ${100 - intensity * 100}, ${0.5 + intensity * 0.5})`;
            this.ctx.fillRect(enemy.x, enemy.y, enemy.width, enemy.height);
            
            // 光る効果
            this.ctx.globalCompositeOperation = 'screen';
            this.ctx.fillStyle = `rgba(255, 0, 0, ${intensity * 0.3})`;
            this.ctx.fillRect(enemy.x - 5, enemy.y - 5, enemy.width + 10, enemy.height + 10);
        } else {
            // フォールバック描画
            this.ctx.fillStyle = `rgba(255, ${100 - intensity * 155}, ${100 - intensity * 100}, 1)`;
            this.ctx.fillRect(enemy.x, enemy.y, enemy.width, enemy.height);
        }
        
        this.ctx.restore();
        
        // ライフバーも赤く光らせる
        if (enemy.life < enemy.maxLife || enemy.type === 'azure') {
            this.ctx.save();
            this.ctx.shadowColor = '#ff0000';
            this.ctx.shadowBlur = 5 + intensity * 5;
            enemy.renderLifeBar(this.ctx);
            this.ctx.restore();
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
        let frontLineY = 0;
        this.enemies.forEach(enemy => {
            if (enemy.y > frontLineY) {
                frontLineY = enemy.y;
            }
        });
        
        const spawnY = this.enemies.length > 0 ? frontLineY + 40 : 100;
        
        const x = GAME_CONFIG.MARGIN + Math.random() * (GAME_CONFIG.CANVAS_WIDTH - 2 * GAME_CONFIG.MARGIN - 30);
        
        const newKubernetes = new Enemy(x, spawnY, 'kubernetes', this.imageManager);
        
        console.log('復活前のスピード:', newKubernetes.speed);
        newKubernetes.speed = GAME_CONFIG.ENEMY_SPEED * 1.5;
        newKubernetes.isRevived = true;
        console.log('復活後のスピード:', newKubernetes.speed);
        console.log('基本スピード:', GAME_CONFIG.ENEMY_SPEED);
        
        this.enemies.push(newKubernetes);
        
        console.log(`Kubernetes復活！最前列位置: (${x}, ${spawnY}) スピード: ${newKubernetes.speed}`);
    }
    
    checkGameEnd() {
        const azureExists = this.enemies.some(enemy => enemy.type === 'azure');
        if (!azureExists) {
            this.gameOver(true);
            return;
        }
        
        if (this.enemies.length === 0) {
            this.gameOver(true);
            return;
        }
        
        // 敵の侵入チェック
        for (let enemy of this.enemies) {
            if (enemy.y > GAME_CONFIG.CANVAS_HEIGHT - 100) {
                // 侵入時のスローモーション演出を開始
                this.startInvasionAnimation(enemy);
                return;
            }
        }
    }
    
    startInvasionAnimation(invadingEnemy) {
        if (this.isExploding) return; // 既に演出中の場合は無視
        
        this.isExploding = true; // 演出フラグを共用
        this.explosionStartTime = Date.now();
        this.slowMotionFactor = 0.2; // より遅いスローモーション
        this.invadingEnemy = invadingEnemy; // 侵入した敵を記録
        
        console.log('敵侵入！スローモーション演出開始');
        
        // 2秒後にゲームオーバー
        setTimeout(() => {
            this.slowMotionFactor = 1.0;
            this.invadingEnemy = null;
            this.gameOver(false);
        }, 2000);
    }
    
    gameOver(victory) {
        this.state = GAME_STATES.GAME_OVER;
        
        const rank = this.rankingManager.addScore(this.playerName, this.score);
        
        // 勝利時と敗北時で背景色を変更
        if (victory) {
            // 勝利時は半透明のオレンジ色
            this.ctx.fillStyle = 'rgba(255, 140, 0, 0.8)';
        } else {
            // 敗北時は半透明の青色
            this.ctx.fillStyle = 'rgba(0, 50, 150, 0.8)';
        }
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
            this.showStartScreen();
            return;
        }
        
        if (this.state === GAME_STATES.NAME_INPUT) {
            this.renderNameInput();
            return;
        }
        
        if (this.state === GAME_STATES.RANKING) {
            this.showRanking();
            return;
        }
        
        if (this.state === GAME_STATES.GAME_OVER) {
            return;
        }
        
        this.ctx.fillStyle = '#000';
        this.ctx.fillRect(0, 0, GAME_CONFIG.CANVAS_WIDTH, GAME_CONFIG.CANVAS_HEIGHT);
        
        if (this.state === GAME_STATES.PLAYING) {
            this.renderStars(this.ctx);
            
            // プレイヤー描画（爆発中は非表示）
            if (this.player && !this.isExploding) {
                this.player.render(this.ctx);
            }
            
            this.missiles.forEach(missile => missile.render(this.ctx));
            this.enemyMissiles.forEach(missile => missile.render(this.ctx));
            
            // 敵の描画（侵入時は赤く光る）
            this.enemies.forEach(enemy => {
                if (this.invadingEnemy && enemy === this.invadingEnemy) {
                    // 侵入した敵を赤く光らせる
                    this.renderGlowingEnemy(enemy);
                } else {
                    enemy.render(this.ctx);
                }
            });
            
            this.biceps.forEach(bicep => bicep.render(this.ctx)); // Bicepの描画
            
            // 爆発エフェクトの描画
            this.explosions.forEach(explosion => explosion.render(this.ctx));
        }
    }
    
    updateUI() {
        document.getElementById('score').textContent = `スコア: ${this.score}`;
    }
    
    gameLoop() {
        this.update();
        this.render();
        requestAnimationFrame(() => this.gameLoop());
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