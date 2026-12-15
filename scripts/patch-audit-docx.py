#!/usr/bin/env python3
"""Post-process the audit docx (WPS/Office compatibility, per docx skill toc.md):
1. Remove empty <w:pgNumType/> from document.xml (cover section artifact)
2. Patch footer PAGE fields with explicit format switches:
   - footer containing marker color 7F8081 -> PAGE \\* ROMAN \\* MERGEFORMAT
   - footer containing marker color 808080 -> PAGE \\* arabic \\* MERGEFORMAT
"""
import re
import shutil
import sys
import zipfile

path = sys.argv[1]
tmp = path + ".tmp"

zin = zipfile.ZipFile(path, "r")
zout = zipfile.ZipFile(tmp, "w", zipfile.ZIP_DEFLATED)

for item in zin.infolist():
    data = zin.read(item.filename)
    if item.filename == "word/document.xml":
        xml = data.decode("utf-8")
        xml = xml.replace("<w:pgNumType/>", "")
        data = xml.encode("utf-8")
    elif re.match(r"word/footer\d+\.xml$", item.filename):
        xml = data.decode("utf-8")
        if "PAGE" in xml:
            if "7F8081" in xml:
                xml = re.sub(
                    r"(<w:instrText[^>]*>)\s*PAGE\s*(</w:instrText>)",
                    r"\1 PAGE \\* ROMAN \\* MERGEFORMAT \2",
                    xml,
                )
                xml = re.sub(
                    r'(<w:fldSimple[^>]*w:instr=")\s*PAGE\s*(")',
                    r"\1 PAGE \\* ROMAN \\* MERGEFORMAT \2",
                    xml,
                )
            elif "808080" in xml:
                xml = re.sub(
                    r"(<w:instrText[^>]*>)\s*PAGE\s*(</w:instrText>)",
                    r"\1 PAGE \\* arabic \\* MERGEFORMAT \2",
                    xml,
                )
                xml = re.sub(
                    r'(<w:fldSimple[^>]*w:instr=")\s*PAGE\s*(")',
                    r"\1 PAGE \\* arabic \\* MERGEFORMAT \2",
                    xml,
                )
        data = xml.encode("utf-8")
    zout.writestr(item, data)

zin.close()
zout.close()
shutil.move(tmp, path)
print("patched", path)
