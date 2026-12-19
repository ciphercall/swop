const qrStyle = {
  width: 1000,
  height: 1000,
  data: 'https://swopme.app',
  margin: 0,
  qrOptions: {
    typeNumber: '0',
    mode: 'Byte',
    errorCorrectionLevel: 'Q',
  },
  imageOptions: {
    hideBackgroundDots: true,
    imageSize: 0.4,
    margin: 0,
  },
  dotsOptions: {
    type: 'dots',
    color: '#080808',
  },
  backgroundOptions: {
    color: '#ffffff',
  },
  image:
    'data:image/jpeg;base64,PHN2ZyB4bWxucz0iaHR0cDovL3d3dy53My5vcmcvMjAwMC9zdmciIHZpZXdCb3g9IjAgMCAzMjMuNSAzMjMuNSI+PGRlZnM+PHN0eWxlPi5jbHMtMXtmaWxsOiNmZmY7fS5jbHMtMntmaWxsOm5vbmU7c3Ryb2tlOiMwMDA7c3Ryb2tlLW1pdGVybGltaXQ6MTA7fTwvc3R5bGU+PC9kZWZzPjx0aXRsZT5Bc3NldCAzPC90aXRsZT48ZyBpZD0iTGF5ZXJfMiIgZGF0YS1uYW1lPSJMYXllciAyIj48ZyBpZD0iTGF5ZXJfMS0yIiBkYXRhLW5hbWU9IkxheWVyIDEiPjxnIGlkPSJMYXllcl8xLTItMiIgZGF0YS1uYW1lPSJMYXllciAxLTIiPjxjaXJjbGUgY3g9IjE2MS40NCIgY3k9IjE2NC43MiIgcj0iMzQiLz48cGF0aCBjbGFzcz0iY2xzLTEiIGQ9Ik0xNDIuNzYsMTYzLjc4czIuMjctLjIxLDIuMjcsMS44MS40Nyw0LjMyLTIuNjgsNC4zMmgtMy43N3MtMS4yNywwLTEuMjctLjc1LS4yMy0xLjQ1LDEuNDYtMS40NWgzLjY3Yy40NiwwLC43NS4xMy43NS0uNTlzLjItMS4zNi0uODEtMS4zNmgtMi43M2EyLjA2LDIuMDYsMCwwLDEtMi4yOS0yLjE2VjE2MmExLjg3LDEuODcsMCwwLDEsMi4xMS0yaDQuMjRjLjUyLDAsMS4xNS0uMTEsMS4xNS45cy0uMDgsMS4wNi0xLjUsMS4wNmgtMy41N2MtLjMyLDAtLjQsMC0uNC41NXYuOTJjMCwuMzguMi40MS42OS40MVoiLz48cGF0aCBjbGFzcz0iY2xzLTEiIGQ9Ik0xNTUuMjYsMTYzLjM3cy0xLjQxLDQuNjctMS42MSw1LjI1LTEuMjEsMS43LTIuMTMsMS0xLjUtMy0xLjczLTMuNzUtMS41My01LjEtMS42NC01LjQ3YS41Ni41NiwwLDAsMSwuNi0uNzVjLjQ5LDAsMS4yMS0uMTgsMS40NC42NnMxLjksNi40NiwxLjksNi40NiwxLjczLTUuMTksMS45My01Ljg4LjU5LTEuMzQsMS4zMy0xLjM0LDEuMDkuNTYsMS4yNywxLjE0bDEuODEsNi4wOXMyLTYuMTIsMi4xOS02LjU4YTEsMSwwLDAsMSwxLjI3LS42NWMuNzIuMTYuODYuMzMuNjYsMS4wNXMtMi4zMyw3LjUyLTIuNzEsOC4xNS0uNTcsMS4wOS0xLjQxLDEuMDktMS4zNS0uNzctMS43My0xLjkyUzE1NS4yNiwxNjMuMzcsMTU1LjI2LDE2My4zN1oiLz48cGF0aCBjbGFzcz0iY2xzLTEiIGQ9Ik0xNjkuNDcsMTU5LjgzYy00LDAtMy44OSwxLjU1LTMuODksNC4wNnYzLjY5YTIuNjcsMi42NywwLDAsMCwyLjM2LDIuMjZIMTcxYzMuNCwwLDMuNC0xLjk0LDMuNC0yLjkyVjE2My42QzE3NC40LDE2MC4yOSwxNzMuNDQsMTU5LjgzLDE2OS40NywxNTkuODNabTMsNy4xNGEuODMuODMsMCwwLDEtLjgzLjg0aC0zLjI5YS44My44MywwLDAsMS0uODMtLjgzaDB2LTQuMmEuODQuODQsMCwwLDEsLjgzLS44NGgzLjI5YS44NC44NCwwLDAsMSwuODMuODRaIi8+PHBhdGggY2xhc3M9ImNscy0xIiBkPSJNMTc5LjI5LDE2NS43OXYzLjA2YzAsLjcyLS4xNCwxLS45NSwxcy0xLjA5LjExLTEuMDktMS42NHYtMy4zMmMwLS41NC4xMS0xLDEuNDctMWgzLjU0Yy43OCwwLDEuMzUuMDgsMS4zNS0uNjRzLjM1LTEuMzgtLjcyLTEuMzhoLTQuNzhjLS44NiwwLTEuMzUtMiwuNTItMmg0LjI5Yy44MSwwLDIuNjYuNDMsMi42NiwzLjA5cy0xLjU5LDIuODgtNC4xNywyLjg4WiIvPjwvZz48cmVjdCBjbGFzcz0iY2xzLTIiIHg9IjAuNSIgeT0iMC41IiB3aWR0aD0iMzIyLjUiIGhlaWdodD0iMzIyLjUiIHJ4PSI0Ni43MSIvPjwvZz48L2c+PC9zdmc+',
  dotsOptionsHelper: {
    colorType: {
      single: true,
      gradient: false,
    },
    gradient: {
      linear: true,
      radial: false,
      color1: '#6a1a4c',
      color2: '#6a1a4c',
      rotation: '0',
    },
  },
  cornersSquareOptions: {
    type: 'dot',
    color: '#000000',
  },
  cornersSquareOptionsHelper: {
    colorType: {
      single: true,
      gradient: false,
    },
    gradient: {
      linear: true,
      radial: false,
      color1: '#000000',
      color2: '#000000',
      rotation: '0',
    },
  },
  cornersDotOptions: {
    type: 'dot',
    color: '#000000',
  },
  cornersDotOptionsHelper: {
    colorType: {
      single: true,
      gradient: false,
    },
    gradient: {
      linear: true,
      radial: false,
      color1: '#000000',
      color2: '#000000',
      rotation: '0',
    },
  },
  backgroundOptionsHelper: {
    colorType: {
      single: true,
      gradient: false,
    },
    gradient: {
      linear: true,
      radial: false,
      color1: '#ffffff',
      color2: '#ffffff',
      rotation: '0',
    },
  },
};

module.exports = qrStyle;
