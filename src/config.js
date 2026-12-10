/* game.config.json 과 같은 내용(assets 검사 규칙만 뺌). 둘 중 하나를 고치면 다른 하나도 고친다.
 * (게임 코드에서 fetch 로 JSON을 읽지 않으려고 모듈로 둔다.) */
export const CONFIG = {
  "title": "Stack Overrun",
  "renderer": "webgl",
  "resolution": [
    1920,
    1080
  ],
  "targetFps": 60,
  "seed": 1337,
  "port": 8099,
  "defaultTier": "medium",
  "tiers": {
    "low": {
      "renderScale": 1.0,
      "shadows": 0
    },
    "medium": {
      "renderScale": 1.0,
      "shadows": 0
    },
    "high": {
      "renderScale": 1.0,
      "shadows": 0
    },
    "ultra": {
      "renderScale": 1.0,
      "shadows": 0
    }
  },
  "cameras": [
    {
      "name": "newbugs",
      "pos": [
        -560,
        120,
        240.01
      ],
      "look": [
        -560,
        0,
        240
      ],
      "fov": 30
    },
    {
      "name": "start",
      "pos": [
        0,
        120,
        0.01
      ],
      "look": [
        0,
        0,
        0
      ],
      "fov": 30
    },
    {
      "name": "memory",
      "pos": [
        -560,
        120,
        -239.99
      ],
      "look": [
        -560,
        0,
        -240
      ],
      "fov": 30
    },
    {
      "name": "core",
      "pos": [
        556,
        120,
        690.01
      ],
      "look": [
        556,
        0,
        690
      ],
      "fov": 30
    },
    {
      "name": "horde",
      "pos": [
        0,
        160,
        0.01
      ],
      "look": [
        0,
        0,
        0
      ],
      "fov": 30
    },
    {
      "name": "sector",
      "pos": [
        0,
        120,
        620.01
      ],
      "look": [
        0,
        0,
        620
      ],
      "fov": 30
    }
  ],
  "systems": [
    "01-pixel-render",
    "02-arena",
    "03-player",
    "04-enemies",
    "05-code-runtime",
    "06-code-editor",
    "07-growth",
    "08-effects",
    "09-sound",
    "10-flow",
    "11-leaderboard"
  ]
};
