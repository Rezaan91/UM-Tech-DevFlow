from app.config import settings

TASK_PROMPTS = {
    "refactor": """You are an expert software engineer. Refactor the following code to improve:
- Readability and clarity
- Code structure and organization  
- Naming conventions
- Remove redundancy

Return a JSON object with two fields:
- "code": the refactored code (string)
- "explanation": a brief explanation of changes made (string)

Only return valid JSON, no markdown.
""",
    "bugfix": """You are an expert debugger. Analyze the following code and fix any bugs, including:
- Logic errors
- Edge cases not handled
- Potential runtime errors
- Security vulnerabilities

Return a JSON object with two fields:
- "code": the fixed code (string)  
- "explanation": a description of bugs found and fixed (string)

Only return valid JSON, no markdown.
""",
    "optimize": """You are a performance optimization expert. Optimize the following code for:
- Time complexity
- Space complexity
- Algorithmic efficiency
- Resource usage

Return a JSON object with two fields:
- "code": the optimized code (string)
- "explanation": explanation of optimizations and their complexity improvements (string)

Only return valid JSON, no markdown.
""",
    "docstring": """You are a technical documentation expert. Add comprehensive docstrings/comments to the following code including:
- Function/class descriptions
- Parameter documentation
- Return value documentation
- Usage examples where appropriate

Return a JSON object with two fields:
- "code": the code with added documentation (string)
- "explanation": summary of documentation added (string)

Only return valid JSON, no markdown.
""",
    "explain": """You are a code educator. Explain what the following code does in plain English:
- Overall purpose
- Step-by-step breakdown
- Key concepts used
- Potential use cases

Return a JSON object with two fields:
- "code": the original code unchanged (string)
- "explanation": a detailed, clear explanation (string)

Only return valid JSON, no markdown.
""",
}


async def generate_with_anthropic(code: str, task_type: str) -> dict:
    """Generate AI suggestion using Anthropic Claude."""
    import anthropic
    import json

    if not settings.ANTHROPIC_API_KEY:
        raise ValueError("ANTHROPIC_API_KEY not configured")

    client = anthropic.Anthropic(api_key=settings.ANTHROPIC_API_KEY)
    system_prompt = TASK_PROMPTS.get(task_type, TASK_PROMPTS["refactor"])

    message = client.messages.create(
        model="claude-sonnet-4-20250514",
        max_tokens=4096,
        system=system_prompt,
        messages=[{"role": "user", "content": f"```\n{code}\n```"}],
    )

    raw = message.content[0].text.strip()
    # Strip potential markdown fences
    if raw.startswith("```"):
        raw = raw.split("\n", 1)[1].rsplit("```", 1)[0].strip()

    result = json.loads(raw)
    return {
        "code": result.get("code", code),
        "explanation": result.get("explanation", ""),
        "model": "claude-sonnet-4-20250514",
        "provider": "anthropic",
    }


async def generate_with_openai(code: str, task_type: str) -> dict:
    """Generate AI suggestion using OpenAI."""
    import openai
    import json

    if not settings.OPENAI_API_KEY:
        raise ValueError("OPENAI_API_KEY not configured")

    client = openai.AsyncOpenAI(api_key=settings.OPENAI_API_KEY)
    system_prompt = TASK_PROMPTS.get(task_type, TASK_PROMPTS["refactor"])

    response = await client.chat.completions.create(
        model="gpt-4o",
        messages=[
            {"role": "system", "content": system_prompt},
            {"role": "user", "content": f"```\n{code}\n```"},
        ],
        max_tokens=4096,
        response_format={"type": "json_object"},
    )

    raw = response.choices[0].message.content.strip()
    result = json.loads(raw)
    return {
        "code": result.get("code", code),
        "explanation": result.get("explanation", ""),
        "model": "gpt-4o",
        "provider": "openai",
    }


async def generate_suggestion(code: str, task_type: str, provider: str = "anthropic") -> dict:
    """Main dispatcher — tries preferred provider, falls back to other."""
    if provider == "anthropic":
        try:
            return await generate_with_anthropic(code, task_type)
        except Exception as e:
            if settings.OPENAI_API_KEY:
                return await generate_with_openai(code, task_type)
            raise e
    else:
        try:
            return await generate_with_openai(code, task_type)
        except Exception as e:
            if settings.ANTHROPIC_API_KEY:
                return await generate_with_anthropic(code, task_type)
            raise e
