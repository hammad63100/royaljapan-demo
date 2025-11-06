import { useEffect, useState } from "react";

export default function WalletHeader(){
    const [account, setAccount] = useState(null)
    const [connecting, setConnecting] = useState(false)
    const [providers, setProviders] = useState(null)
    const [showProviderList, setShowProviderList] = useState(false)
    const [errorMsg, setErrorMsg] = useState('')
    const [showDropdown, setShowDropdown] = useState(false)
    const [providerForActions, setProviderForActions] = useState(null)

    const shortAddress = (addr)=>{
        if(!addr) return ''
        return addr.slice(0,6) + '...' + addr.slice(-4)
    }

    const detectProviders = ()=>{
        if(typeof window === 'undefined') return null
        const eth = window.ethereum
        if(!eth) return null
        // some wallets inject multiple providers
        if(Array.isArray(eth.providers)) return eth.providers
        return [eth]
    }

    const connectWithProvider = async (prov)=>{
        setErrorMsg('')
        try{
            if(!prov) return setErrorMsg('No wallet provider available')
            setConnecting(true)
            // Primary: request accounts
            let accounts = null
            try{
                accounts = await prov.request({ method: 'eth_requestAccounts' })
            }catch(reqErr){
                // user may have blocked popup or provider doesn't support eth_requestAccounts directly
                console.warn('eth_requestAccounts failed', reqErr)
            }

            if(accounts && accounts[0]){
                setAccount(accounts[0])
                setProviderForActions(prov)
                setShowProviderList(false)
                setErrorMsg('')
                return
            }

            // Fallback: try asking for permissions (some wallets support this)
            try{
                if(prov.request){
                    await prov.request({ method: 'wallet_requestPermissions', params: [{ eth_accounts: {} }] })
                    const accounts2 = await prov.request({ method: 'eth_accounts' })
                    if(accounts2 && accounts2[0]){
                        setAccount(accounts2[0])
                        setProviderForActions(prov)
                        setShowProviderList(false)
                        setErrorMsg('')
                        return
                    }
                }
            }catch(permErr){
                console.warn('wallet_requestPermissions failed', permErr)
            }

            // If we reached here, no account was returned.
            setErrorMsg('No account was returned. Please open your wallet extension (MetaMask), unlock it, and approve the connection. Then click "Connect Wallet" again.')
        }catch(e){
            console.error('connectWallet', e)
            setErrorMsg('Failed to connect: ' + (e?.message||e))
        }finally{setConnecting(false)}
    }

    const copyAddress = async ()=>{
        if(!account) return
        try{
            if(navigator.clipboard && navigator.clipboard.writeText){
                await navigator.clipboard.writeText(account)
            } else {
                const ta = document.createElement('textarea')
                ta.value = account
                document.body.appendChild(ta)
                ta.select()
                document.execCommand('copy')
                document.body.removeChild(ta)
            }
            const prev = document.getElementById('copy-feedback')
            if(prev) prev.textContent = 'Copied!'
            setTimeout(()=>{ if(prev) prev.textContent = '' }, 1500)
        }catch(e){ console.error('copy failed', e) }
    }

    const disconnect = ()=>{
        // There is no standard disconnect for injected wallets; simply clear local state
        setAccount(null)
        setProviderForActions(null)
        setShowDropdown(false)
    }

    useEffect(()=>{
        if(typeof window === 'undefined') return
        const list = detectProviders()
        setProviders(list)

        const getAccounts = async ()=>{
            try{
                if(list && list[0]){
                    // prefer the first provider for eth_accounts
                    const accounts = await list[0].request({ method: 'eth_accounts' })
                    if(accounts && accounts[0]) setAccount(accounts[0])
                }
            }catch(e){ console.error(e) }
        }
        getAccounts()

        const handleAccountsChanged = (accounts)=>{
            if(accounts && accounts[0]) setAccount(accounts[0])
            else setAccount(null)
        }
        if(window.ethereum && window.ethereum.on){
            window.ethereum.on('accountsChanged', handleAccountsChanged)
        }
        return ()=>{
            if(window.ethereum && window.ethereum.removeListener){
                window.ethereum.removeListener('accountsChanged', handleAccountsChanged)
            }
        }
    }, [])

    const renderProviderLabel = (p)=>{
        if(!p) return 'Wallet'
        if(p.isMetaMask) return 'MetaMask'
        if(p.isCoinbaseWallet) return 'Coinbase Wallet'
        if(p.isFrame) return 'Frame'
        return p._providerName || 'Wallet'
    }

    return (
        <div className="wallet pc" style={{display:'flex',alignItems:'center',gap:8,position:'relative'}}>
            {account ? (
                <>
                    <button onClick={()=>setShowDropdown(v=>!v)} style={{display:'flex',alignItems:'center',gap:8,padding:'6px 8px',background:'#fff',border:'1px solid #ddd',borderRadius:6}}>
                        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg"><path d="M12 2C8.13 2 5 5.13 5 9c0 3.88 3.13 7 7 7s7-3.12 7-7c0-3.87-3.13-7-7-7z" stroke="#222" strokeWidth="1.2" strokeLinecap="round" strokeLinejoin="round"/></svg>
                        <span style={{fontWeight:500}}>{shortAddress(account)}</span>
                    </button>
                    {showDropdown && (
                        <div style={{position:'absolute',top:44,right:0,background:'#fff',border:'1px solid #ddd',padding:10,borderRadius:6,zIndex:60,minWidth:200}}>
                            <div style={{fontSize:13,marginBottom:8,wordBreak:'break-all'}}>{account}</div>
                            <div style={{display:'flex',gap:6}}>
                                <button onClick={copyAddress} style={{padding:'6px 8px'}}>Copy</button>
                                <button onClick={disconnect} style={{padding:'6px 8px'}}>Disconnect</button>
                            </div>
                        </div>
                    )}
                    <span id="copy-feedback" style={{color:'#0b0',fontSize:12}}></span>
                </>
            ) : (
                <>
                    {providers && providers.length>1 ? (
                        <>
                            <button onClick={()=>setShowProviderList(v=>!v)} className="btn-connect" style={{padding:'6px 10px'}}>
                                Choose Wallet
                            </button>
                            {showProviderList && (
                                <div style={{position:'absolute',top:'40px',right:0,background:'#fff',border:'1px solid #ddd',padding:8,zIndex:50}}>
                                    {providers.map((p,idx)=> (
                                        <div key={idx} style={{marginBottom:6}}>
                                            <button onClick={()=>connectWithProvider(p)} style={{padding:'6px 10px'}}>{renderProviderLabel(p)}</button>
                                        </div>
                                    ))}
                                </div>
                            )}
                        </>
                    ) : providers && providers.length===1 ? (
                        <button onClick={()=>connectWithProvider(providers[0])} className="btn-connect" style={{padding:'6px 10px'}}>
                            {connecting? 'Connecting...' : 'Connect Wallet'}
                        </button>
                        ) : (
                        <div style={{display:'flex',flexDirection:'column',gap:6}}>
                            <button onClick={()=>window.open('https://metamask.io','_blank')} className="btn-connect" style={{padding:'6px 10px'}}>
                                Install MetaMask
                            </button>
                            {errorMsg && (
                                <div style={{color:'#b00',fontSize:13,maxWidth:260}}>
                                    {errorMsg}
                                    <div style={{marginTop:6}}>
                                        <button onClick={()=>{
                                            // helper: open the wallet UI directly where possible
                                            try{ if(window.ethereum && window.ethereum.open) window.ethereum.open() }catch(e){}
                                            setShowProviderList(false)
                                        }} style={{padding:'4px 8px'}}>Open Wallet</button>
                                        <button onClick={()=>{ setErrorMsg(''); setShowProviderList(false); if(providers && providers[0]) connectWithProvider(providers[0]) }} style={{padding:'4px 8px',marginLeft:6}}>Retry</button>
                                    </div>
                                </div>
                            )}
                        </div>
                    )}
                </>
            )}
        </div>
    )
}
