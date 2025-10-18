import { DOM } from '../framework/index.js';

export default class NotFound {
    constructor() {
        this.countdown = 5;
        this.intervalId = null;
    }

    startCountdown() {
        if (this.intervalId) {
            clearInterval(this.intervalId);
        }

        this.intervalId = setInterval(() => {
            this.countdown--;
            if (this.countdown <= 0) {
                clearInterval(this.intervalId);
                window.location.href = '/';
            } else {
                // Force re-render to update countdown
                if (this.onUpdate) {
                    this.onUpdate();
                }
            }
        }, 1000);
    }

    destroy() {
        if (this.intervalId) {
            clearInterval(this.intervalId);
            this.intervalId = null;
        }
    }

    render() {
        // Start countdown on first render
        if (!this.intervalId) {
            this.startCountdown();
        }

        return DOM.createElement('div', { 
            class: 'not-found-screen',
            style: `
                min-height: 100vh;
                display: flex;
                flex-direction: column;
                align-items: center;
                justify-content: center;
                background: linear-gradient(135deg, #1a1a2e 0%, #0f3460 50%, #16213e 100%);
                color: #fff;
                font-family: 'Courier New', monospace;
                text-align: center;
                padding: 20px;
                position: relative;
                overflow: hidden;
            `
        }, [
            // Background animation
            DOM.createElement('div', {
                style: `
                    position: absolute;
                    top: 0;
                    left: 0;
                    width: 100%;
                    height: 100%;
                    background-image: 
                        linear-gradient(rgba(255, 255, 255, 0.05) 1px, transparent 1px),
                        linear-gradient(90deg, rgba(255, 255, 255, 0.05) 1px, transparent 1px);
                    background-size: 50px 50px;
                    pointer-events: none;
                    animation: gridMove 20s linear infinite;
                `
            }),

            // Main content
            DOM.createElement('div', {
                class: 'not-found-content',
                style: `
                    position: relative;
                    z-index: 1;
                    max-width: 600px;
                `
            }, [
                // 404 Number
                DOM.createElement('div', {
                    class: 'error-code',
                    style: `
                        font-size: 120px;
                        font-weight: bold;
                        color: #ffff00;
                        text-shadow: 
                            6px 0 0 #000,
                            -6px 0 0 #000,
                            0 6px 0 #000,
                            0 -6px 0 #000,
                            6px 6px 0 #000,
                            -6px -6px 0 #000,
                            6px -6px 0 #000,
                            -6px 6px 0 #000,
                            0 0 20px rgba(255, 255, 0, 0.5);
                        letter-spacing: 10px;
                        margin-bottom: 20px;
                        animation: errorPulse 2s infinite;
                    `
                }, ['404']),

                // Bomb emoji
                DOM.createElement('div', {
                    style: `
                        font-size: 80px;
                        margin-bottom: 20px;
                        animation: bombShake 0.5s infinite;
                    `
                }, ['💣']),

                // Error message
                DOM.createElement('h1', {
                    style: `
                        font-size: 36px;
                        color: #ffff00;
                        text-shadow: 3px 3px 0 #000;
                        margin-bottom: 20px;
                        letter-spacing: 2px;
                    `
                }, ['PAGE NOT FOUND!']),

                // Description
                DOM.createElement('p', {
                    style: `
                        font-size: 18px;
                        color: #fff;
                        text-shadow: 2px 2px 0 #000;
                        margin-bottom: 30px;
                        line-height: 1.6;
                    `
                }, ['Oops! This page exploded like a bomb! 💥']),

                // Countdown message
                DOM.createElement('div', {
                    class: 'countdown-box',
                    style: `
                        background: rgba(0, 0, 0, 0.6);
                        border: 4px solid #ffff00;
                        border-style: outset;
                        padding: 20px;
                        margin: 20px 0;
                        box-shadow: 
                            inset -2px -2px 0 rgba(0, 0, 0, 0.5),
                            inset 2px 2px 0 rgba(255, 255, 255, 0.2),
                            0 0 20px rgba(255, 255, 0, 0.3);
                    `
                }, [
                    DOM.createElement('p', {
                        style: `
                            color: #fff;
                            margin-bottom: 10px;
                            font-size: 16px;
                        `
                    }, ['Redirecting to home in...']),
                    DOM.createElement('div', {
                        style: `
                            font-size: 48px;
                            font-weight: bold;
                            color: #ff4444;
                            text-shadow: 3px 3px 0 #000;
                            animation: countdownPulse 1s infinite;
                        `
                    }, [this.countdown.toString()])
                ]),

                // Action buttons
                DOM.createElement('div', {
                    class: 'button-container',
                    style: `
                        display: flex;
                        gap: 20px;
                        justify-content: center;
                        flex-wrap: wrap;
                    `
                }, [
                    // Home button
                    DOM.createElement('button', {
                        class: 'retro-btn home-btn',
                        style: `
                            padding: 15px 30px;
                            font-size: 18px;
                            font-weight: bold;
                            font-family: 'Courier New', monospace;
                            background: #00ff00;
                            color: #000;
                            border: 4px solid #000;
                            border-style: outset;
                            cursor: pointer;
                            text-transform: uppercase;
                            letter-spacing: 2px;
                            box-shadow: 
                                inset -2px -2px 0 #008800,
                                inset 2px 2px 0 #88ff88,
                                4px 4px 0 #000;
                            transition: all 0.1s;
                        `,
                        onclick: () => {
                            this.destroy();
                            window.location.href = '/';
                        },
                        onmousedown: (e) => {
                            e.target.style.transform = 'translate(2px, 2px)';
                            e.target.style.boxShadow = 'inset 2px 2px 0 #008800';
                        },
                        onmouseup: (e) => {
                            e.target.style.transform = '';
                            e.target.style.boxShadow = 'inset -2px -2px 0 #008800, inset 2px 2px 0 #88ff88, 4px 4px 0 #000';
                        }
                    }, ['🏠 GO HOME']),

                    // Back button
                    DOM.createElement('button', {
                        class: 'retro-btn back-btn',
                        style: `
                            padding: 15px 30px;
                            font-size: 18px;
                            font-weight: bold;
                            font-family: 'Courier New', monospace;
                            background: #4444ff;
                            color: #fff;
                            border: 4px solid #000;
                            border-style: outset;
                            cursor: pointer;
                            text-transform: uppercase;
                            letter-spacing: 2px;
                            box-shadow: 
                                inset -2px -2px 0 #0000cc,
                                inset 2px 2px 0 #8888ff,
                                4px 4px 0 #000;
                            transition: all 0.1s;
                        `,
                        onclick: () => {
                            this.destroy();
                            window.history.back();
                        },
                        onmousedown: (e) => {
                            e.target.style.transform = 'translate(2px, 2px)';
                            e.target.style.boxShadow = 'inset 2px 2px 0 #0000cc';
                        },
                        onmouseup: (e) => {
                            e.target.style.transform = '';
                            e.target.style.boxShadow = 'inset -2px -2px 0 #0000cc, inset 2px 2px 0 #8888ff, 4px 4px 0 #000';
                        }
                    }, ['⬅️ GO BACK'])
                ])
            ]),

            // Add keyframe animations as a style tag
            DOM.createElement('style', {}, [`
                @keyframes errorPulse {
                    0%, 100% { transform: scale(1); }
                    50% { transform: scale(1.05); }
                }

                @keyframes bombShake {
                    0%, 100% { transform: rotate(0deg); }
                    25% { transform: rotate(-5deg); }
                    75% { transform: rotate(5deg); }
                }

                @keyframes countdownPulse {
                    0%, 100% { transform: scale(1); opacity: 1; }
                    50% { transform: scale(1.2); opacity: 0.8; }
                }

                @keyframes gridMove {
                    0% { background-position: 0 0; }
                    100% { background-position: 50px 50px; }
                }

                .retro-btn:hover {
                    transform: translate(1px, 1px);
                }
            `])
        ]);
    }
}

