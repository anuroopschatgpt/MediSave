#!/usr/bin/env python3
"""Post-process the report docx per toc.md rules:
1. Remove empty <w:pgNumType/> (cover/TOC sections emit it; confuses WPS)
2. Patch bare PAGE instrText -> PAGE \\* arabic \\* MERGEFORMAT (body footer)
"""
import re, shutil, sys, zipfile, os

SRC = "/home/z/my-project/download/MediSave_UIUX_Improvement_Report.docx"
TMP = SRC + ".tmp"

with zipfile.ZipFile(SRC, "r") as zin:
    names = zin.namelist()
    with zipfile.ZipFile(TMP, "w", zipfile.ZIP_DEFLATED) as zout:
        for name in names:
            data = zin.read(name)
            if name == "word/document.xml":
                xml = data.decode("utf-8")
                before = xml.count("<w:pgNumType/>")
                xml = xml.replace("<w:pgNumType/>", "")
                print(f"document.xml: removed {before} empty pgNumType")
                data = xml.encode("utf-8")
            elif re.match(r"word/footer\d+\.xml", name):
                xml = data.decode("utf-8")
                new_xml, n = re.subn(
                    r"(<w:instrText[^>]*>)\s*PAGE\s*(</w:instrText>)",
                    r"\1 PAGE \\* arabic \\* MERGEFORMAT \2",
                    xml,
                )
                if n:
                    print(f"{name}: patched {n} PAGE field(s) -> arabic")
                data = new_xml.encode("utf-8")
            zout.writestr(name, data)

shutil.move(TMP, SRC)
print("Post-processing complete:", SRC)
