import httpx
import urllib.parse
from bs4 import BeautifulSoup
from typing import List, Dict, Any
from sqlmodel import Session, select
from models import SystemConfig

# 模拟普通 Chrome 浏览器的 Headers，防止被搜索引擎拦截
DEFAULT_HEADERS = {
    "User-Agent": "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36",
    "Accept": "text/html,application/xhtml+xml,application/xml;q=0.9,image/webp,image/apng,*/*;q=0.8",
    "Accept-Language": "zh-CN,zh;q=0.9,en;q=0.8",
    "Accept-Encoding": "gzip, deflate, br",
    "Cache-Control": "max-age=0"
}

async def search_cn_bing_html(query: str, count: int = 5) -> List[Dict[str, str]]:
    """
    国内直连免 API Key 方案：爬取微软必应中国区 (cn.bing.com) 的搜索页面并解析结果。
    此方案无需 API Key 且在国内可以直接稳定访问。
    """
    results = []
    encoded_query = urllib.parse.quote(query)
    # 使用 cn.bing.com，并指定中文市场 (mkt=zh-CN)
    url = f"https://cn.bing.com/search?q={encoded_query}&mkt=zh-CN"
    
    try:
        async with httpx.AsyncClient(timeout=10.0, headers=DEFAULT_HEADERS) as client:
            response = await client.get(url, follow_redirects=True)
            if response.status_code != 200:
                return results
            
            soup = BeautifulSoup(response.text, "html.parser")
            # 必应的搜索结果一般包裹在 <li class="b_algo"> 中
            items = soup.find_all("li", class_="b_algo")
            
            for item in items[:count]:
                # 寻找标题链接
                title_el = item.find("h2")
                if not title_el:
                    continue
                a_el = title_el.find("a")
                if not a_el:
                    continue
                
                title = a_el.get_text(strip=True)
                link = a_el.get("href", "")
                
                # 寻找摘要内容，常见于 class="b_caption" 或 div.b_snippet 中
                snippet = ""
                snippet_el = item.find(class_="b_caption")
                if snippet_el:
                    # 尝试寻找段落描述
                    desc_el = snippet_el.find("p")
                    if desc_el:
                        snippet = desc_el.get_text(strip=True)
                
                if not snippet:
                    # 备用：寻找带有 snippets 的 div
                    snippet_div = item.find(class_="b_snippet")
                    if snippet_div:
                        snippet = snippet_div.get_text(strip=True)
                        
                if not snippet:
                    # 实在找不到，取列表块里的所有文本
                    snippet = item.get_text(strip=True)[:150]
                
                if title and link:
                    results.append({
                        "title": title,
                        "link": link,
                        "snippet": snippet
                    })
    except Exception as e:
        print(f"必应网页爬取搜索失败: {e}")
        
    return results

async def search_bing_api(query: str, api_key: str, count: int = 5) -> List[Dict[str, str]]:
    """
    官方 API 方案：调用微软 Azure 上的 Bing Web Search API。
    在国内直连访问，性能最稳定。
    """
    results = []
    url = "https://api.bing.microsoft.com/v7.0/search"
    headers = {"Ocp-Apim-Subscription-Key": api_key}
    params = {
        "q": query,
        "count": count,
        "mkt": "zh-CN",
        "safeSearch": "Moderate"
    }
    
    try:
        async with httpx.AsyncClient(timeout=10.0) as client:
            response = await client.get(url, headers=headers, params=params)
            if response.status_code == 200:
                data = response.json()
                web_pages = data.get("webPages", {}).get("value", [])
                for page in web_pages[:count]:
                    results.append({
                        "title": page.get("name", ""),
                        "link": page.get("url", ""),
                        "snippet": page.get("snippet", "")
                    })
    except Exception as e:
        print(f"Bing API 搜索失败: {e}")
        
    return results

async def search_web(query: str, session: Session, count: int = 5) -> List[Dict[str, str]]:
    """
    对外统一搜索接口。优先从系统配置中读取管理员设置的 bing_api_key；
    如果没有配置，则自动降级到免 Key 的 cn.bing.com 网页抓取直连方案。
    """
    # 读取系统配置中的 Bing API Key
    config = session.exec(select(SystemConfig).where(SystemConfig.key == "bing_api_key")).first()
    api_key = config.value if config else None
    
    if api_key and api_key.strip():
        # 使用官方 API
        api_results = await search_bing_api(query, api_key.strip(), count)
        if api_results:
            return api_results
            
    # 无 Key 或 API 调用失败，自动降级至网页解析方案
    return await search_cn_bing_html(query, count)
