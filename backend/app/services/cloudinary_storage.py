from io import BytesIO
from urllib.parse import urlsplit

import cloudinary
from cloudinary import uploader
from cloudinary.exceptions import Error as CloudinaryError

from app.core.config import settings


class CloudinaryNotConfiguredError(Exception):
    pass


class CloudinaryUploadError(Exception):
    pass


def is_cloudinary_url(url: str | None) -> bool:
    if not url:
        return False
    try:
        parsed = urlsplit(url)
    except ValueError:
        return False
    return parsed.scheme == "https" and parsed.hostname == "res.cloudinary.com"


def upload_image(image_bytes: bytes, subfolder: str) -> str:
    if not all(
        (
            settings.cloudinary_cloud_name,
            settings.cloudinary_api_key,
            settings.cloudinary_api_secret,
        )
    ):
        raise CloudinaryNotConfiguredError

    cloudinary.config(
        cloud_name=settings.cloudinary_cloud_name,
        api_key=settings.cloudinary_api_key,
        api_secret=settings.cloudinary_api_secret,
        secure=True,
    )

    root_folder = settings.cloudinary_folder.strip("/")
    folder = "/".join(part for part in (root_folder, subfolder.strip("/")) if part)

    try:
        result = uploader.upload(
            BytesIO(image_bytes),
            folder=folder,
            resource_type="image",
            unique_filename=True,
        )
    except CloudinaryError as exc:
        raise CloudinaryUploadError from exc

    secure_url = result.get("secure_url")
    if not isinstance(secure_url, str) or not is_cloudinary_url(secure_url):
        raise CloudinaryUploadError("Cloudinary did not return a secure image URL.")
    return secure_url


def upload_model(
    model: bytes | str,
    filename: str,
    subfolder: str = "3d_models",
) -> str:
    if not all(
        (
            settings.cloudinary_cloud_name,
            settings.cloudinary_api_key,
            settings.cloudinary_api_secret,
        )
    ):
        raise CloudinaryNotConfiguredError

    cloudinary.config(
        cloud_name=settings.cloudinary_cloud_name,
        api_key=settings.cloudinary_api_key,
        api_secret=settings.cloudinary_api_secret,
        secure=True,
    )

    root_folder = settings.cloudinary_folder.strip("/")
    folder = "/".join(part for part in (root_folder, subfolder.strip("/")) if part)

    try:
        result = uploader.upload(
            BytesIO(model) if isinstance(model, bytes) else model,
            folder=folder,
            resource_type="raw",
            use_filename=True,
            unique_filename=True,
        )
    except CloudinaryError as exc:
        raise CloudinaryUploadError from exc

    secure_url = result.get("secure_url")
    if not isinstance(secure_url, str) or not is_cloudinary_url(secure_url):
        raise CloudinaryUploadError("Cloudinary did not return a secure model URL.")
    return secure_url
