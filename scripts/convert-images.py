"""Convert images below the current working directory to ./converted as WebP.

Requires Pillow: python -m pip install Pillow
Run from the folder containing your images: python path/to/convert-images.py
"""

import argparse
import os
from pathlib import Path

from PIL import Image, ImageOps, ImageSequence


# Default WebP quality (1-100). Override per run with --quality.
QUALITY = 90


def convert(source, target, quality):
    with Image.open(source) as original:
        frames = [
            ImageOps.exif_transpose(frame).convert('RGBA')
            for frame in ImageSequence.Iterator(original)
        ]
        options = dict(format='WEBP', quality=quality, method=6)
        if len(frames) > 1:
            options.update(
                save_all=True,
                append_images=frames[1:],
                duration=[
                    frame.info.get('duration', 100)
                    for frame in ImageSequence.Iterator(original)
                ],
                loop=original.info.get('loop', 0),
            )
        target.parent.mkdir(parents=True, exist_ok=True)
        # Exclusive creation prevents overwriting an existing conversion.
        try:
            with target.open('xb') as output:
                frames[0].save(output, **options)
        except FileExistsError:
            raise
        except Exception:
            target.unlink(missing_ok=True)
            raise


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--quality', type=int, default=QUALITY, choices=range(1, 101), metavar='1-100')
    args = parser.parse_args()
    root = Path.cwd().resolve()
    destination = root / 'converted'
    extensions = Image.registered_extensions()
    converted = skipped = failed = 0
    before = after = 0

    for directory, folders, files in os.walk(root, followlinks=False):
        folders[:] = sorted(
            folder for folder in folders
            if not (Path(directory) / folder).is_symlink()
            and (Path(directory) / folder).resolve() != destination
        )
        for name in sorted(files):
            source = Path(directory) / name
            if source.is_symlink() or source.suffix.lower() not in extensions:
                continue
            relative = source.relative_to(root)
            # Keep the original extension to avoid collisions (photo.jpg/photo.png).
            target = destination / relative.parent / (relative.name + '.webp')
            try:
                convert(source, target, args.quality)
                before += source.stat().st_size
                after += target.stat().st_size
                converted += 1
                print(f'OK: {relative} -> {target.relative_to(root)}')
            except FileExistsError:
                skipped += 1
                print(f'SKIP (already exists): {target.relative_to(root)}')
            except Exception as error:
                failed += 1
                print(f'ERROR: {relative}: {error}')

    print(f'Converted: {converted}; skipped: {skipped}; failed: {failed}')
    if before:
        print(f'Total: {before:,} -> {after:,} bytes ({1 - after / before:.1%} smaller)')
    return 1 if failed else 0


if __name__ == '__main__':
    raise SystemExit(main())
