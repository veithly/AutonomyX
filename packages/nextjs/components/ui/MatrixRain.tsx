"use client";

import { useEffect, useRef } from "react";

// x402 and ERC-8004 code snippets for Matrix rain effect
const codeSnippets = [
  "x402",
  "ERC8004",
  "HTTP/402",
  "payable",
  "function",
  "contract",
  "address",
  "uint256",
  "mapping",
  "struct",
  "event",
  "emit",
  "require",
  "return",
  "public",
  "view",
  "paymentRequired",
  "verifyPayment",
  "AgentIdentity",
  "tokenId",
  "chainId",
  "signature",
  "nonce",
  "receipt",
  "mint()",
  "burn()",
  "transfer",
  "approve",
  "0x402",
  "bytes32",
  "keccak256",
  "abi.encode",
  "msg.sender",
  "msg.value",
  "block.timestamp",
  "IERC721",
  "IERC20",
  "onchain",
  "agent",
  "invoke",
  "pricing",
  "ownerOf",
  "balanceOf",
  "allowance",
];

interface Column {
  x: number;
  y: number;
  snippet: string;
  charIndex: number;
  speed: number;
}

export function MatrixRain() {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const fontSize = 9;
    const charHeight = fontSize + 1;
    const columnWidth = 8; // Very dense columns

    let columns: Column[] = [];

    const initColumns = () => {
      canvas.width = window.innerWidth;
      canvas.height = window.innerHeight;

      const numCols = Math.ceil(canvas.width / columnWidth);
      columns = [];

      for (let i = 0; i < numCols; i++) {
        // Start at random positions across the entire screen, not just top
        const randomY = Math.random() * canvas.height * 2 - canvas.height;
        columns.push({
          x: i * columnWidth,
          y: randomY,
          snippet: codeSnippets[Math.floor(Math.random() * codeSnippets.length)],
          charIndex: 0,
          speed: 0.2 + Math.random() * 0.4,
        });
      }
    };

    initColumns();
    window.addEventListener("resize", initColumns);

    let animationId: number;

    const render = () => {
      // Faster fade for shorter trails
      ctx.fillStyle = "rgba(255, 255, 255, 0.08)";
      ctx.fillRect(0, 0, canvas.width, canvas.height);

      ctx.font = `${fontSize}px "Courier New", monospace`;

      for (const col of columns) {
        // Draw each character of the snippet vertically
        for (let i = 0; i < col.snippet.length; i++) {
          const char = col.snippet[i];
          const y = col.y + i * charHeight;

          // Only draw if visible
          if (y > -charHeight && y < canvas.height + charHeight) {
            // Gray color
            const isHead = i === col.snippet.length - 1;
            ctx.fillStyle = isHead
              ? "rgba(150, 150, 150, 0.4)"
              : "rgba(180, 180, 180, 0.25)";
            ctx.fillText(char, col.x, y);
          }
        }

        // Move down slowly
        col.y += col.speed;

        // Reset when entire snippet is off screen
        const totalHeight = col.snippet.length * charHeight;
        if (col.y > canvas.height + totalHeight) {
          col.y = -totalHeight - Math.random() * 200;
          col.snippet = codeSnippets[Math.floor(Math.random() * codeSnippets.length)];
          col.speed = 0.3 + Math.random() * 0.5;
        }
      }

      animationId = requestAnimationFrame(render);
    };

    render();

    return () => {
      cancelAnimationFrame(animationId);
      window.removeEventListener("resize", initColumns);
    };
  }, []);

  return (
    <canvas
      ref={canvasRef}
      style={{
        position: "fixed",
        top: 0,
        left: 0,
        width: "100%",
        height: "100%",
        pointerEvents: "none",
        zIndex: 0,
      }}
    />
  );
}





