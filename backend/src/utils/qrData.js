const qrcode = {
  width: 300,
  height: 300,
  data: 'https://www.swopme.app',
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
    color: '#31c0fc',
    gradient: {
      type: 'linear',
      rotation: 2.0594885173533086,
      colorStops: [
        { offset: 0, color: '#31c0fc' },
        { offset: 1, color: '#9352fd' },
      ],
    },
  },
  backgroundOptions: {
    color: '#ffffff',
  },
  image:
    'https://res.cloudinary.com/bayshore/image/upload/v1659433400/vbdfgfd_1_uu3atx.png',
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
    color: '#31c0fc',
    gradient: {
      type: 'linear',
      rotation: 0,
      colorStops: [
        { offset: 0, color: '#31c0fc' },
        { offset: 1, color: '#9353fd' },
      ],
    },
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
    color: '#31c0fc',
    gradient: {
      type: 'linear',
      rotation: 0,
      colorStops: [
        { offset: 0, color: '#31c0fc' },
        { offset: 1, color: '#9353fd' },
      ],
    },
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
module.exports = qrcode;
