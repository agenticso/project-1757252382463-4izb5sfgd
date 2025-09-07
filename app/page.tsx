'use client';

import { useState, useEffect, useCallback, useRef } from 'react';

interface Tank {
  id: string;
  x: number;
  y: number;
  direction: 'up' | 'down' | 'left' | 'right';
  health: number;
  isPlayer: boolean;
  lastShot: number;
}

interface Bullet {
  id: string;
  x: number;
  y: number;
  direction: 'up' | 'down' | 'left' | 'right';
  speed: number;
  owner: string;
}

interface Obstacle {
  x: number;
  y: number;
  width: number;
  height: number;
  destructible: boolean;
}

const GAME_WIDTH = 800;
const GAME_HEIGHT = 600;
const TANK_SIZE = 30;
const BULLET_SIZE = 6;
const BULLET_SPEED = 8;
const TANK_SPEED = 3;

export default function TankBattleGame() {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const gameLoopRef = useRef<number | null>(null);
  const keysRef = useRef<Set<string>>(new Set());
  
  const [gameState, setGameState] = useState<'playing' | 'gameOver' | 'paused'>('playing');
  const [score, setScore] = useState(0);
  const [playerTank, setPlayerTank] = useState<Tank>({
    id: 'player',
    x: GAME_WIDTH / 2,
    y: GAME_HEIGHT - 60,
    direction: 'up',
    health: 3,
    isPlayer: true,
    lastShot: 0
  });
  
  const [enemyTanks, setEnemyTanks] = useState<Tank[]>([]);
  const [bullets, setBullets] = useState<Bullet[]>([]);
  const [obstacles, setObstacles] = useState<Obstacle[]>([]);
  const [touchControls, setTouchControls] = useState({ up: false, down: false, left: false, right: false });

  // Initialize game
  const initializeGame = useCallback(() => {
    // Create obstacles
    const newObstacles: Obstacle[] = [];
    for (let i = 0; i < 20; i++) {
      newObstacles.push({
        x: Math.random() * (GAME_WIDTH - 40),
        y: Math.random() * (GAME_HEIGHT - 200) + 50,
        width: 40,
        height: 40,
        destructible: Math.random() > 0.5
      });
    }
    setObstacles(newObstacles);

    // Create enemy tanks
    const newEnemies: Tank[] = [];
    for (let i = 0; i < 5; i++) {
      newEnemies.push({
        id: `enemy-${i}`,
        x: Math.random() * (GAME_WIDTH - TANK_SIZE),
        y: Math.random() * 200,
        direction: ['up', 'down', 'left', 'right'][Math.floor(Math.random() * 4)] as 'up' | 'down' | 'left' | 'right',
        health: 1,
        isPlayer: false,
        lastShot: 0
      });
    }
    setEnemyTanks(newEnemies);

    setBullets([]);
    setScore(0);
    setGameState('playing');
  }, []);

  // Handle keyboard input
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      keysRef.current.add(e.key.toLowerCase());
      if (e.key === ' ') {
        e.preventDefault();
        shootBullet(playerTank);
      }
    };

    const handleKeyUp = (e: KeyboardEvent) => {
      keysRef.current.delete(e.key.toLowerCase());
    };

    window.addEventListener('keydown', handleKeyDown);
    window.addEventListener('keyup', handleKeyUp);

    return () => {
      window.removeEventListener('keydown', handleKeyDown);
      window.removeEventListener('keyup', handleKeyUp);
    };
  }, [playerTank]); // Note: shootBullet is not included as it would cause infinite re-renders

  // Shoot bullet
  const shootBullet = useCallback((tank: Tank) => {
    const now = Date.now();
    if (now - tank.lastShot < 500) return; // Rate limit

    const bullet: Bullet = {
      id: `bullet-${now}-${tank.id}`,
      x: tank.x + TANK_SIZE / 2,
      y: tank.y + TANK_SIZE / 2,
      direction: tank.direction,
      speed: BULLET_SPEED,
      owner: tank.id
    };

    setBullets(prev => [...prev, bullet]);
    
    if (tank.isPlayer) {
      setPlayerTank(prev => ({ ...prev, lastShot: now }));
    }
  }, []);

  // Check collision between two rectangles
  const checkCollision = (rect1: { x: number; y: number; width: number; height: number }, rect2: { x: number; y: number; width: number; height: number }) => {
    return rect1.x < rect2.x + rect2.width &&
           rect1.x + rect1.width > rect2.x &&
           rect1.y < rect2.y + rect2.height &&
           rect1.y + rect1.height > rect2.y;
  };

  // Update game logic
  const updateGame = useCallback(() => {
    if (gameState !== 'playing') return;

    // Update player tank
    setPlayerTank(prev => {
      const newTank = { ...prev };
      const keys = keysRef.current;
      
      // Keyboard controls
      if (keys.has('w') || keys.has('arrowup') || touchControls.up) {
        newTank.y = Math.max(0, newTank.y - TANK_SPEED);
        newTank.direction = 'up';
      }
      if (keys.has('s') || keys.has('arrowdown') || touchControls.down) {
        newTank.y = Math.min(GAME_HEIGHT - TANK_SIZE, newTank.y + TANK_SPEED);
        newTank.direction = 'down';
      }
      if (keys.has('a') || keys.has('arrowleft') || touchControls.left) {
        newTank.x = Math.max(0, newTank.x - TANK_SPEED);
        newTank.direction = 'left';
      }
      if (keys.has('d') || keys.has('arrowright') || touchControls.right) {
        newTank.x = Math.min(GAME_WIDTH - TANK_SIZE, newTank.x + TANK_SPEED);
        newTank.direction = 'right';
      }

      return newTank;
    });

    // Update enemy tanks
    setEnemyTanks(prev => prev.map(enemy => {
      const newEnemy = { ...enemy };
      
      // Simple AI: move randomly and shoot occasionally
      if (Math.random() < 0.02) {
        const directions = ['up', 'down', 'left', 'right'];
        newEnemy.direction = directions[Math.floor(Math.random() * 4)] as 'up' | 'down' | 'left' | 'right';
      }

      // Move in current direction
      switch (newEnemy.direction) {
        case 'up':
          newEnemy.y = Math.max(0, newEnemy.y - TANK_SPEED);
          break;
        case 'down':
          newEnemy.y = Math.min(GAME_HEIGHT - TANK_SIZE, newEnemy.y + TANK_SPEED);
          break;
        case 'left':
          newEnemy.x = Math.max(0, newEnemy.x - TANK_SPEED);
          break;
        case 'right':
          newEnemy.x = Math.min(GAME_WIDTH - TANK_SIZE, newEnemy.x + TANK_SPEED);
          break;
      }

      // Shoot occasionally
      if (Math.random() < 0.01) {
        shootBullet(newEnemy);
      }

      return newEnemy;
    }));

    // Update bullets
    setBullets(prev => {
      return prev.map(bullet => {
        const newBullet = { ...bullet };
        switch (bullet.direction) {
          case 'up':
            newBullet.y -= bullet.speed;
            break;
          case 'down':
            newBullet.y += bullet.speed;
            break;
          case 'left':
            newBullet.x -= bullet.speed;
            break;
          case 'right':
            newBullet.x += bullet.speed;
            break;
        }
        return newBullet;
      }).filter(bullet => {
        // Remove bullets that are out of bounds
        return bullet.x >= 0 && bullet.x <= GAME_WIDTH && 
               bullet.y >= 0 && bullet.y <= GAME_HEIGHT;
      });
    });

    // Check bullet collisions
    setBullets(prev => {
      const remainingBullets = [...prev];
      
      prev.forEach(bullet => {
        const bulletRect = { x: bullet.x, y: bullet.y, width: BULLET_SIZE, height: BULLET_SIZE };
        
        // Check collision with obstacles
        obstacles.forEach(obstacle => {
          if (checkCollision(bulletRect, obstacle)) {
            const bulletIndex = remainingBullets.findIndex(b => b.id === bullet.id);
            if (bulletIndex !== -1) {
              remainingBullets.splice(bulletIndex, 1);
            }
            
            if (obstacle.destructible) {
              setObstacles(prev => prev.filter(o => o !== obstacle));
            }
          }
        });

        // Check collision with tanks
        if (bullet.owner !== 'player') {
          const playerRect = { x: playerTank.x, y: playerTank.y, width: TANK_SIZE, height: TANK_SIZE };
          if (checkCollision(bulletRect, playerRect)) {
            const bulletIndex = remainingBullets.findIndex(b => b.id === bullet.id);
            if (bulletIndex !== -1) {
              remainingBullets.splice(bulletIndex, 1);
            }
            
            setPlayerTank(prev => ({ ...prev, health: prev.health - 1 }));
            if (playerTank.health <= 1) {
              setGameState('gameOver');
            }
          }
        }

        // Check collision with enemy tanks
        if (bullet.owner === 'player') {
          enemyTanks.forEach(enemy => {
            const enemyRect = { x: enemy.x, y: enemy.y, width: TANK_SIZE, height: TANK_SIZE };
            if (checkCollision(bulletRect, enemyRect)) {
              const bulletIndex = remainingBullets.findIndex(b => b.id === bullet.id);
              if (bulletIndex !== -1) {
                remainingBullets.splice(bulletIndex, 1);
              }
              
              setEnemyTanks(prev => prev.filter(e => e.id !== enemy.id));
              setScore(prev => prev + 100);
            }
          });
        }
      });
      
      return remainingBullets;
    });

    // Check if all enemies are defeated
    if (enemyTanks.length === 0) {
      // Spawn new wave
      const newEnemies: Tank[] = [];
      for (let i = 0; i < Math.min(5 + Math.floor(score / 500), 10); i++) {
        newEnemies.push({
          id: `enemy-${Date.now()}-${i}`,
          x: Math.random() * (GAME_WIDTH - TANK_SIZE),
          y: Math.random() * 200,
          direction: ['up', 'down', 'left', 'right'][Math.floor(Math.random() * 4)] as 'up' | 'down' | 'left' | 'right',
          health: 1,
          isPlayer: false,
          lastShot: 0
        });
      }
      setEnemyTanks(newEnemies);
    }
  }, [gameState, playerTank, enemyTanks, obstacles, touchControls, shootBullet, score]);

  // Render game
  const render = useCallback(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    // Clear canvas
    ctx.fillStyle = '#1a1a1a';
    ctx.fillRect(0, 0, GAME_WIDTH, GAME_HEIGHT);

    // Draw obstacles
    obstacles.forEach(obstacle => {
      ctx.fillStyle = obstacle.destructible ? '#8B4513' : '#666666';
      ctx.fillRect(obstacle.x, obstacle.y, obstacle.width, obstacle.height);
    });

    // Draw player tank
    ctx.fillStyle = '#00ff00';
    ctx.fillRect(playerTank.x, playerTank.y, TANK_SIZE, TANK_SIZE);
    
    // Draw tank barrel
    ctx.fillStyle = '#00aa00';
    const barrelLength = 20;
    const centerX = playerTank.x + TANK_SIZE / 2;
    const centerY = playerTank.y + TANK_SIZE / 2;
    
    switch (playerTank.direction) {
      case 'up':
        ctx.fillRect(centerX - 2, centerY - barrelLength, 4, barrelLength);
        break;
      case 'down':
        ctx.fillRect(centerX - 2, centerY, 4, barrelLength);
        break;
      case 'left':
        ctx.fillRect(centerX - barrelLength, centerY - 2, barrelLength, 4);
        break;
      case 'right':
        ctx.fillRect(centerX, centerY - 2, barrelLength, 4);
        break;
    }

    // Draw enemy tanks
    enemyTanks.forEach(enemy => {
      ctx.fillStyle = '#ff0000';
      ctx.fillRect(enemy.x, enemy.y, TANK_SIZE, TANK_SIZE);
      
      // Draw enemy barrel
      ctx.fillStyle = '#aa0000';
      const barrelLength = 20;
      const centerX = enemy.x + TANK_SIZE / 2;
      const centerY = enemy.y + TANK_SIZE / 2;
      
      switch (enemy.direction) {
        case 'up':
          ctx.fillRect(centerX - 2, centerY - barrelLength, 4, barrelLength);
          break;
        case 'down':
          ctx.fillRect(centerX - 2, centerY, 4, barrelLength);
          break;
        case 'left':
          ctx.fillRect(centerX - barrelLength, centerY - 2, barrelLength, 4);
          break;
        case 'right':
          ctx.fillRect(centerX, centerY - 2, barrelLength, 4);
          break;
      }
    });

    // Draw bullets
    ctx.fillStyle = '#ffff00';
    bullets.forEach(bullet => {
      ctx.fillRect(bullet.x, bullet.y, BULLET_SIZE, BULLET_SIZE);
    });
  }, [playerTank, enemyTanks, bullets, obstacles]);

  // Game loop
  useEffect(() => {
    const gameLoop = () => {
      updateGame();
      render();
      gameLoopRef.current = requestAnimationFrame(gameLoop);
    };

    gameLoopRef.current = requestAnimationFrame(gameLoop);

    return () => {
      if (gameLoopRef.current !== null) {
        cancelAnimationFrame(gameLoopRef.current);
      }
    };
  }, [updateGame, render]);

  // Touch controls
  const handleTouchStart = (direction: string) => {
    setTouchControls(prev => ({ ...prev, [direction]: true }));
  };

  const handleTouchEnd = (direction: string) => {
    setTouchControls(prev => ({ ...prev, [direction]: false }));
  };

  const handleShoot = () => {
    shootBullet(playerTank);
  };

  useEffect(() => {
    initializeGame();
  }, [initializeGame]);

  return (
    <div className="flex flex-col items-center justify-center min-h-screen bg-gray-900 p-4">
      <div className="mb-4 text-white text-center">
        <h1 className="text-3xl font-bold mb-2">坦克大战</h1>
        <div className="flex gap-6 text-lg">
          <span>得分: {score}</span>
          <span>生命: {playerTank.health}</span>
        </div>
      </div>

      <div className="relative w-full max-w-4xl aspect-[4/3]">
        <canvas
          ref={canvasRef}
          width={GAME_WIDTH}
          height={GAME_HEIGHT}
          className="w-full h-full border-2 border-gray-600 bg-black object-contain"
        />
        
        {gameState === 'gameOver' && (
          <div className="absolute inset-0 bg-black bg-opacity-75 flex items-center justify-center">
            <div className="text-center text-white">
              <h2 className="text-4xl font-bold mb-4">游戏结束</h2>
              <p className="text-xl mb-4">最终得分: {score}</p>
              <button
                onClick={initializeGame}
                className="px-6 py-3 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors"
              >
                重新开始
              </button>
            </div>
          </div>
        )}
      </div>

      {/* Desktop Controls Info */}
      <div className="mt-4 text-white text-center hidden md:block">
        <p className="text-sm mb-2">键盘控制: WASD 或 方向键移动, 空格键射击</p>
      </div>

      {/* Mobile Touch Controls */}
      <div className="mt-4 md:hidden">
        <div className="flex justify-center gap-4 mb-4">
          <button
            onTouchStart={() => handleTouchStart('up')}
            onTouchEnd={() => handleTouchEnd('up')}
            className="w-16 h-16 bg-gray-700 text-white rounded-lg active:bg-gray-600 select-none"
          >
            ↑
          </button>
        </div>
        <div className="flex justify-center gap-4 mb-4">
          <button
            onTouchStart={() => handleTouchStart('left')}
            onTouchEnd={() => handleTouchEnd('left')}
            className="w-16 h-16 bg-gray-700 text-white rounded-lg active:bg-gray-600 select-none"
          >
            ←
          </button>
          <button
            onTouchStart={handleShoot}
            className="w-16 h-16 bg-red-600 text-white rounded-lg active:bg-red-700 select-none"
          >
            🔥
          </button>
          <button
            onTouchStart={() => handleTouchStart('right')}
            onTouchEnd={() => handleTouchEnd('right')}
            className="w-16 h-16 bg-gray-700 text-white rounded-lg active:bg-gray-600 select-none"
          >
            →
          </button>
        </div>
        <div className="flex justify-center gap-4">
          <button
            onTouchStart={() => handleTouchStart('down')}
            onTouchEnd={() => handleTouchEnd('down')}
            className="w-16 h-16 bg-gray-700 text-white rounded-lg active:bg-gray-600 select-none"
          >
            ↓
          </button>
        </div>
      </div>

      {/* Game Instructions */}
      <div className="mt-6 text-white text-center max-w-md">
        <p className="text-sm text-gray-300">
          消灭所有敌方坦克获得分数！棕色障碍物可以摧毁，灰色障碍物无法摧毁。
        </p>
      </div>
    </div>
  );
}