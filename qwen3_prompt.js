const fs=require('fs'), tokenizer=require('./semantic_tokenizer.js');
const prompts=JSON.parse(fs.readFileSync(0,'utf8'));
process.stdout.write(JSON.stringify(prompts.map(q=>tokenizer.qwen3(q))));
