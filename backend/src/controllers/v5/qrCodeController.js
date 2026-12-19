const qrCodeService = require('../../services/qrCodeService');
//TODO:: Testing ✅
exports.createQrCode = async (req, res, next) => {
  try {
    const { micrositeId, currentUrl, qrStyleData, qrCodeSvgName } = req.body;

    const styleType = qrCodeSvgName ?? 'style1';
    const overLayImage = qrStyleData?.image ?? '';
    const qrstyleData = {
      ...qrStyleData,
      data: currentUrl,
      width: 550,
      height: 550,
      margin: 50,
    };

    const result = await qrCodeService.createQrCode(
      micrositeId,
      qrstyleData,
      currentUrl,
      overLayImage,
      styleType
    );
    console.log('🚀 ~ exports.createQrCode= ~ result:', result);
    res.status(200).send(result);
  } catch (error) {
    console.log('🚀 ~ exports.createQrCode= ~ error:', error);
    next(error);
  }
};
//TODO:: Testing ✅
exports.getQrCode = async (req, res, next) => {
  try {
    const { id } = req.params;
    const qrCode = await qrCodeService.getQrCode(id);
    res.status(200).json({
      status: 'success',
      data: qrCode,
    });
  } catch (error) {
    next(error);
  }
};
