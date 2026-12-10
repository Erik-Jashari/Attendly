// attendance module: constants shared by backend and frontend.

/** @typedef {'PRESENT' | 'LATE' | 'ABSENT' | 'EXCUSED'} AttendanceStatusValue */

export const AttendanceStatus = Object.freeze({
  PRESENT: 'PRESENT',
  LATE: 'LATE',
  ABSENT: 'ABSENT',
  EXCUSED: 'EXCUSED',
});

export const ScanRejectReason = Object.freeze({
  INVALID_TOKEN: 'INVALID_TOKEN',
  NOT_ACTIVE: 'NOT_ACTIVE',
  NOT_ENROLLED: 'NOT_ENROLLED',
  ALREADY_SCANNED: 'ALREADY_SCANNED',
});

export const ScanRejectMessages = Object.freeze({
  INVALID_TOKEN: 'Kodi QR ka skaduar ose nuk vlen, skanoni përsëri.',
  NOT_ACTIVE: 'Llogaria juaj nuk është aktive.',
  NOT_ENROLLED: 'Nuk jeni i regjistruar në këtë lëndë.',
  ALREADY_SCANNED: 'Prezenca juaj për këtë seancë është shënuar tashmë.',
});
