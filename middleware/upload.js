const multer = require("multer");
const path = require("path");


const storage = multer.diskStorage({
  destination: (req, file, cb) => {
    cb(null, "public/uploads/");
  },
  filename: (req, file, cb) => {
    
    const uniqueSuffix = Date.now() + "-" + Math.round(Math.random() * 1e9);
    cb(null, uniqueSuffix + path.extname(file.originalname));
  },
});


const fileFilter = (req, file, cb) => {
  console.log("File received:", {
    fieldname: file.fieldname,
    originalname: file.originalname,
    mimetype: file.mimetype,
    size: file.size,
  });

  
  const allowedMimeTypes = [
    "image/jpeg",
    "image/jpg",
    "image/png",
    "image/gif",
    "image/webp",
  ];

  
  const allowedExtensions = [".jpg", ".jpeg", ".png", ".gif", ".webp"];

  
  const fileExtension = path.extname(file.originalname).toLowerCase();

  
  const isMimeTypeValid = allowedMimeTypes.includes(file.mimetype);
  const isExtensionValid = allowedExtensions.includes(fileExtension);

  if (isMimeTypeValid || isExtensionValid) {
    console.log("File accepted:", file.originalname);
    cb(null, true);
  } else {
    console.log("File rejected:", {
      mimetype: file.mimetype,
      extension: fileExtension,
      allowedMimes: allowedMimeTypes,
      allowedExts: allowedExtensions,
    });
    cb(
      new Error("Only image files are allowed (jpeg, jpg, png, gif, webp)"),
      false
    );
  }
};


const upload = multer({
  storage: storage,
  fileFilter: fileFilter,
  limits: {
    fileSize: 5 * 1024 * 1024, 
    fieldSize: 25 * 1024 * 1024, 
  },
});

module.exports = upload;
