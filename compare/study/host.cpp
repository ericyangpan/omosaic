// Minimal equivalents for opaque 8-bit Qt image access and rectangular fills.
#include <vector>
#include <cstdint>
#include <array>
#include <cmath>
#include <algorithm>
using quint32=uint32_t;
using quint64=uint64_t;
using qreal=double;
using qsizetype=size_t;
inline int qRound(double v) {return std::lround(v);}
template <typename T> struct QVector : std::vector<T> {
    bool isEmpty() const {return this->empty();}
};
struct QColor {
    uint8_t r,g,b;
    QColor(int x,int y,int z,int):r(x),g(y),b(z){}
    int red()const{return r;}
    int green()const{return g;}
    int blue()const{return b;}
};
#define QStringLiteral(x) 18,18,22,255
struct QRect {
    int a,b,w,h;
    int left()const{return a;} int right()const{return a+w-1;}
    int top()const{return b;} int bottom()const{return b+h-1;}
    int x()const{return a;} int y()const{return b;}
    int width()const{return w;} int height()const{return h;}
};
struct QImage {
    uint8_t *data; int stride;
    QColor pixelColor(int x,int y)const {
        auto p=data+4*(y*stride+x);
        return QColor(p[0],p[1],p[2],255);
    }
    void fillRect(QRect rect,QColor c) {
        for(int i=rect.b;i<=rect.bottom();i++)
            for(int j=rect.a;j<=rect.right();j++){
                auto p=data+4*(i*stride+j);
                p[0]=c.r;p[1]=c.g;p[2]=c.b;p[3]=255;
            }
    }
};
// PALETTE
extern "C" void paint(uint8_t* data,int w,int,int x,int y,int rw,int rh,int step,quint32 seed){
    QImage painter{data,w};
    QRect region{x,y,rw,rh};
    auto palette=aggregateRedactionPalette(painter,region);
    struct {quint32 redactionSeed;} annotation{seed};
    double scaleX=step/12.,scaleY=scaleX;
    // PAINT
}
