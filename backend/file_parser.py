import os
from pypdf import PdfReader
from docx import Document
import pandas as pd
from fastapi import UploadFile

async def parse_uploaded_file(file: UploadFile) -> str:
    """
    根据文件后缀，解析上传的文档（PDF、Docx、Xlsx/Xls、Txt/Md），
    提取其中的所有关键文本信息。
    """
    filename = file.filename
    content = ""
    
    # 获取文件后缀
    ext = os.path.splitext(filename)[1].lower()
    
    try:
        # 1. 解析 PDF
        if ext == ".pdf":
            reader = PdfReader(file.file)
            text_list = []
            for i, page in enumerate(reader.pages):
                page_text = page.extract_text()
                if page_text:
                    text_list.append(f"--- 第 {i+1} 页 ---\n{page_text}")
            content = "\n".join(text_list)
            
        # 2. 解析 Word (Docx)
        elif ext == ".docx":
            doc = Document(file.file)
            text_list = []
            # 提取段落
            for para in doc.paragraphs:
                if para.text.strip():
                    text_list.append(para.text)
            # 提取表格
            for i, table in enumerate(doc.tables):
                text_list.append(f"\n[表格 {i+1}]:")
                for row in table.rows:
                    row_data = [cell.text.strip() for cell in row.cells]
                    text_list.append(" | ".join(row_data))
            content = "\n".join(text_list)
            
        # 3. 解析 Excel (Xlsx, Xls)
        elif ext in [".xlsx", ".xls"]:
            # 使用 pandas 读取，自动借助 openpyxl
            xls = pd.ExcelFile(file.file)
            text_list = []
            for sheet_name in xls.sheet_names:
                df = pd.read_excel(xls, sheet_name=sheet_name)
                # 剔除全空行
                df.dropna(how='all', inplace=True)
                if not df.empty:
                    text_list.append(f"\n--- 工作表: {sheet_name} ---")
                    # 将 dataframe 转换为 Markdown 表格形式或者简易 csv 形式
                    csv_text = df.to_csv(index=False, sep="|")
                    text_list.append(csv_text)
            content = "\n".join(text_list)
            
        # 4. 解析纯文本 (Txt, Markdown)
        elif ext in [".txt", ".md", ".csv"]:
            file_bytes = await file.read()
            # 尝试 utf-8，不行就 gbk (国内常见)
            try:
                content = file_bytes.decode("utf-8")
            except UnicodeDecodeError:
                content = file_bytes.decode("gbk", errors="ignore")
                
        else:
            raise ValueError(f"暂不支持的文件格式: {ext}")
            
    except Exception as e:
        raise ValueError(f"解析文件 {filename} 失败: {str(e)}")
        
    return content.strip()
